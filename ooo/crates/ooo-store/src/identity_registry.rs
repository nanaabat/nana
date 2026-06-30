use std::collections::HashMap;
use std::path::{Path, PathBuf};

use ooo_types::{mint_node_id, NativeRef, NodeId, Result};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, Default)]
struct RegistryFile {
    native_refs: HashMap<NativeRef, NodeId>,
}

/// Maps host-native references to stable OOO NodeIds.
#[derive(Debug, Clone)]
pub struct IdentityRegistry {
    path: PathBuf,
    native_refs: HashMap<NativeRef, NodeId>,
}

impl IdentityRegistry {
    pub fn open(registry_dir: &Path) -> Result<Self> {
        std::fs::create_dir_all(registry_dir)?;
        let path = registry_dir.join("native_refs.json");
        let native_refs = if path.is_file() {
            let raw = std::fs::read_to_string(&path)?;
            serde_json::from_str::<RegistryFile>(&raw)?.native_refs
        } else {
            HashMap::new()
        };
        Ok(Self { path, native_refs })
    }

    pub fn get(&self, native_ref: &str) -> Option<&NodeId> {
        self.native_refs.get(native_ref)
    }

    /// All `native_ref → node_id` mappings (for pull_configuration node_map).
    pub fn mappings(&self) -> &HashMap<NativeRef, NodeId> {
        &self.native_refs
    }

    /// `node_id → native_ref` for a tool prefix (e.g. `rhino:`).
    pub fn node_map_for_tool(&self, tool_prefix: &str) -> HashMap<NodeId, NativeRef> {
        self.native_refs
            .iter()
            .filter(|(native_ref, _)| native_ref.starts_with(tool_prefix))
            .map(|(native_ref, node_id)| (node_id.clone(), native_ref.clone()))
            .collect()
    }

    /// Return existing NodeId or mint and persist a new one.
    pub fn resolve(&mut self, native_ref: &str) -> Result<NodeId> {
        if let Some(id) = self.native_refs.get(native_ref) {
            return Ok(id.clone());
        }
        let id = mint_node_id();
        self.native_refs
            .insert(native_ref.to_string(), id.clone());
        self.flush()?;
        Ok(id)
    }

    pub fn register(&mut self, native_ref: &str, node_id: NodeId) -> Result<()> {
        self.native_refs
            .insert(native_ref.to_string(), node_id);
        self.flush()
    }

    fn flush(&self) -> Result<()> {
        let file = RegistryFile {
            native_refs: self.native_refs.clone(),
        };
        let raw = serde_json::to_string_pretty(&file)?;
        std::fs::write(&self.path, raw)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_mints_once() {
        let dir = tempfile::tempdir().unwrap();
        let mut reg = IdentityRegistry::open(dir.path()).unwrap();
        let a = reg.resolve("rhino:wall-42").unwrap();
        let b = reg.resolve("rhino:wall-42").unwrap();
        assert_eq!(a, b);
        assert!(a.starts_with("node_"));
    }

    #[test]
    fn persists_across_reopen() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().to_path_buf();
        let id = {
            let mut reg = IdentityRegistry::open(&path).unwrap();
            reg.resolve("rhino:beam-1").unwrap()
        };
        let reg = IdentityRegistry::open(&path).unwrap();
        assert_eq!(reg.get("rhino:beam-1"), Some(&id));
    }
}
