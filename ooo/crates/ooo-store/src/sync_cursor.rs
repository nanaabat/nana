use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use ooo_types::{RecordId, Result, TimelineId};
use serde::{Deserialize, Serialize};

/// Persisted sync cursors: (peer_id, timeline_id) -> last acknowledged record id.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct SyncCursorStore {
    #[serde(default)]
    cursors: HashMap<String, RecordId>,
    #[serde(skip)]
    path: PathBuf,
}

impl SyncCursorStore {
    pub fn open(project_dir: &Path) -> Result<Self> {
        let path = project_dir.join("sync_cursors.json");
        if !path.exists() {
            return Ok(Self {
                cursors: HashMap::new(),
                path,
            });
        }
        let raw = fs::read_to_string(&path)?;
        let mut store: SyncCursorStore = serde_json::from_str(&raw)?;
        store.path = path;
        Ok(store)
    }

    fn key(peer_id: &str, timeline_id: &TimelineId) -> String {
        format!("{peer_id}\u{1f}{timeline_id}")
    }

    pub fn get(&self, peer_id: &str, timeline_id: &TimelineId) -> Option<&RecordId> {
        self.cursors.get(&Self::key(peer_id, timeline_id))
    }

    pub fn set(&mut self, peer_id: &str, timeline_id: &TimelineId, cursor: RecordId) -> Result<()> {
        self.cursors
            .insert(Self::key(peer_id, timeline_id), cursor);
        self.persist()
    }

    fn persist(&self) -> Result<()> {
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent)?;
        }
        let raw = serde_json::to_string_pretty(self)?;
        fs::write(&self.path, raw)?;
        Ok(())
    }
}
