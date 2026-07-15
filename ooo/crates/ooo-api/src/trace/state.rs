//! Trace pad registry (ADR-017): pages, focus, dim, carry.
//! In-memory cache with optional write-through to
//! `{root}/projects/{vault_id}/trace-pads.json` so pads survive restarts.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use ulid::Ulid;

fn default_opacity() -> f32 {
    0.35
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum LookingSource {
    Blank {},
    Record {
        sheet_id: String,
        record_id: String,
    },
    Seal {
        sheet_id: String,
        seal_id: String,
    },
    SheetTip {
        sheet_id: String,
    },
    Hashes {
        content_hashes: Vec<String>,
    },
}

impl Default for LookingSource {
    fn default() -> Self {
        LookingSource::Blank {}
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TracePage {
    pub page_id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default = "default_true")]
    pub visible: bool,
    /// Base opacity when this page is dim (below focus).
    #[serde(default = "default_opacity")]
    pub opacity: f32,
    #[serde(default)]
    pub carried_forward: bool,
    #[serde(default)]
    pub source: LookingSource,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TraceStack {
    pub working_sheet_id: String,
    /// Index of the focus (editable) page. Pages below are dim.
    #[serde(default)]
    pub focus_index: usize,
    pub pages: Vec<TracePage>,
}

/// Host-facing dim state derived from focus (not stored).
#[derive(Debug, Clone, Serialize)]
pub struct TracePageView {
    #[serde(flatten)]
    pub page: TracePage,
    pub index: usize,
    pub dimmed: bool,
    pub is_focus: bool,
    pub display_opacity: f32,
}

#[derive(Debug, Clone, Serialize)]
pub struct TraceStackView {
    pub working_sheet_id: String,
    pub focus_index: usize,
    pub pages: Vec<TracePageView>,
}

#[derive(Default)]
pub struct TraceState {
    /// Data root (`{root}/projects/{vault_id}/trace-pads.json`). None = memory only (tests).
    persist_root: Option<PathBuf>,
    /// Key: `{vault_id}\0{working_sheet_id}`
    stacks: Mutex<HashMap<String, TraceStack>>,
}

fn stack_key(vault_id: &str, sheet_id: &str) -> String {
    format!("{vault_id}\0{sheet_id}")
}

fn pads_file(root: &Path, vault_id: &str) -> PathBuf {
    root.join("projects").join(vault_id).join("trace-pads.json")
}

fn load_vault_pads(root: &Path, vault_id: &str) -> HashMap<String, TraceStack> {
    let path = pads_file(root, vault_id);
    let Ok(bytes) = std::fs::read(&path) else {
        return HashMap::new();
    };
    match serde_json::from_slice::<HashMap<String, TraceStack>>(&bytes) {
        Ok(map) => map,
        Err(err) => {
            tracing::warn!("trace: ignoring unreadable {path:?}: {err}");
            HashMap::new()
        }
    }
}

fn save_vault_pads(root: &Path, vault_id: &str, pads: &HashMap<String, TraceStack>) {
    let path = pads_file(root, vault_id);
    if let Some(dir) = path.parent() {
        if let Err(err) = std::fs::create_dir_all(dir) {
            tracing::warn!("trace: cannot create {dir:?}: {err}");
            return;
        }
    }
    let json = match serde_json::to_vec_pretty(pads) {
        Ok(v) => v,
        Err(err) => {
            tracing::warn!("trace: serialize pads for {vault_id}: {err}");
            return;
        }
    };
    let tmp = path.with_extension("json.tmp");
    if let Err(err) = std::fs::write(&tmp, &json).and_then(|_| std::fs::rename(&tmp, &path)) {
        tracing::warn!("trace: persist {path:?}: {err}");
    }
}

fn clamp_opacity(v: f32) -> f32 {
    if v <= 0.0 {
        0.05
    } else if v > 1.0 {
        1.0
    } else {
        v
    }
}

fn normalize_page(page: &mut TracePage) {
    if page.page_id.trim().is_empty() {
        page.page_id = format!("trp_{}", Ulid::new());
    }
    page.opacity = clamp_opacity(page.opacity);
    if page.label.trim().is_empty() {
        page.label = match &page.source {
            LookingSource::Blank {} => "Working".to_string(),
            LookingSource::Record { .. } => "Moment".to_string(),
            LookingSource::Seal { .. } => "Seal".to_string(),
            LookingSource::SheetTip { sheet_id } => sheet_id.clone(),
            LookingSource::Hashes { .. } => "Hashes".to_string(),
        };
    }
}

fn clamp_focus(stack: &mut TraceStack) {
    if stack.pages.is_empty() {
        stack.focus_index = 0;
        return;
    }
    if stack.focus_index >= stack.pages.len() {
        stack.focus_index = stack.pages.len() - 1;
    }
}

pub fn stack_view(stack: &TraceStack) -> TraceStackView {
    let pages = stack
        .pages
        .iter()
        .enumerate()
        .map(|(index, page)| {
            let is_focus = index == stack.focus_index && !stack.pages.is_empty();
            let dimmed = index < stack.focus_index;
            let display_opacity = if is_focus {
                1.0
            } else if dimmed {
                page.opacity
            } else {
                // Above focus: folded / soft
                (page.opacity * 0.5).max(0.05)
            };
            TracePageView {
                page: page.clone(),
                index,
                dimmed,
                is_focus,
                display_opacity,
            }
        })
        .collect();
    TraceStackView {
        working_sheet_id: stack.working_sheet_id.clone(),
        focus_index: stack.focus_index,
        pages,
    }
}

impl TraceState {
    pub fn new() -> Self {
        Self::default()
    }

    /// Persist pads under `{root}/projects/{vault_id}/trace-pads.json`.
    pub fn with_root(root: impl Into<PathBuf>) -> Self {
        Self {
            persist_root: Some(root.into()),
            stacks: Mutex::new(HashMap::new()),
        }
    }

    pub fn get_stack(&self, vault_id: &str, working_sheet_id: &str) -> TraceStack {
        let key = stack_key(vault_id, working_sheet_id);
        {
            let guard = self.stacks.lock().expect("trace stack lock");
            if let Some(stack) = guard.get(&key) {
                return stack.clone();
            }
        }
        // Cache miss: hydrate this vault's pads from disk (e.g. after restart).
        if let Some(root) = &self.persist_root {
            let pads = load_vault_pads(root, vault_id);
            if !pads.is_empty() {
                let mut guard = self.stacks.lock().expect("trace stack lock");
                for (sheet_id, stack) in &pads {
                    guard
                        .entry(stack_key(vault_id, sheet_id))
                        .or_insert_with(|| stack.clone());
                }
                if let Some(stack) = guard.get(&key) {
                    return stack.clone();
                }
            }
        }
        TraceStack {
            working_sheet_id: working_sheet_id.to_string(),
            focus_index: 0,
            pages: vec![],
        }
    }

    fn store_stack(&self, vault_id: &str, working_sheet_id: &str, stack: TraceStack) {
        let key = stack_key(vault_id, working_sheet_id);
        {
            let mut guard = self.stacks.lock().expect("trace stack lock");
            guard.insert(key, stack.clone());
        }
        if let Some(root) = &self.persist_root {
            let mut pads = load_vault_pads(root, vault_id);
            pads.insert(working_sheet_id.to_string(), stack);
            save_vault_pads(root, vault_id, &pads);
        }
    }

    pub fn put_stack(
        &self,
        vault_id: &str,
        working_sheet_id: &str,
        focus_index: usize,
        mut pages: Vec<TracePage>,
    ) -> TraceStack {
        for page in &mut pages {
            normalize_page(page);
        }
        let mut stack = TraceStack {
            working_sheet_id: working_sheet_id.to_string(),
            focus_index,
            pages,
        };
        clamp_focus(&mut stack);
        self.store_stack(vault_id, working_sheet_id, stack.clone());
        stack
    }

    /// Push a new page on top and move focus there (classic new trace sheet).
    pub fn push_page(
        &self,
        vault_id: &str,
        working_sheet_id: &str,
        label: Option<String>,
        source: Option<LookingSource>,
        opacity: Option<f32>,
    ) -> TraceStack {
        let mut stack = self.get_stack(vault_id, working_sheet_id);
        let mut page = TracePage {
            page_id: String::new(),
            label: label.unwrap_or_default(),
            visible: true,
            opacity: opacity.unwrap_or_else(default_opacity),
            carried_forward: false,
            source: source.unwrap_or_default(),
        };
        // New top page is working ink by default.
        if matches!(page.source, LookingSource::Blank {}) {
            page.opacity = 1.0;
        }
        normalize_page(&mut page);
        stack.pages.push(page);
        stack.focus_index = stack.pages.len() - 1;
        // Dim pages below: ensure they have underlay opacity if they were full.
        for i in 0..stack.focus_index {
            if let Some(p) = stack.pages.get_mut(i) {
                if p.opacity >= 0.99 {
                    p.opacity = default_opacity();
                }
            }
        }
        self.store_stack(vault_id, working_sheet_id, stack.clone());
        stack
    }

    /// Flip focus by delta (-1 = older/below, +1 = newer/above).
    pub fn flip(
        &self,
        vault_id: &str,
        working_sheet_id: &str,
        delta: i32,
        focus_index: Option<usize>,
    ) -> TraceStack {
        let mut stack = self.get_stack(vault_id, working_sheet_id);
        if stack.pages.is_empty() {
            return stack;
        }
        if let Some(idx) = focus_index {
            stack.focus_index = idx;
        } else {
            let next = stack.focus_index as i32 + delta;
            stack.focus_index = next.clamp(0, (stack.pages.len() - 1) as i32) as usize;
        }
        clamp_focus(&mut stack);
        self.store_stack(vault_id, working_sheet_id, stack.clone());
        stack
    }

    /// Mark a dim page as carried forward (host bakes geometry into focus).
    pub fn carry_forward(
        &self,
        vault_id: &str,
        working_sheet_id: &str,
        from_page_id: &str,
    ) -> Result<TraceStack, &'static str> {
        let mut stack = self.get_stack(vault_id, working_sheet_id);
        if stack.pages.is_empty() {
            return Err("empty_pad");
        }
        let from_idx = stack
            .pages
            .iter()
            .position(|p| p.page_id == from_page_id)
            .ok_or("unknown_page")?;
        if from_idx == stack.focus_index {
            return Err("cannot_carry_focus");
        }
        if from_idx > stack.focus_index {
            return Err("carry_from_below_only");
        }
        if let Some(page) = stack.pages.get_mut(from_idx) {
            page.carried_forward = true;
        }
        self.store_stack(vault_id, working_sheet_id, stack.clone());
        Ok(stack)
    }
}
