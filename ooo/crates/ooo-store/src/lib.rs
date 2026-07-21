mod data_root;
mod geometry_pool;
mod identity_registry;
mod marker_registry;
mod project_meta;
mod record_log;
mod zip_registry;

pub use data_root::DataRoot;
pub use geometry_pool::{BlobStore, GeometryPool};
pub use identity_registry::IdentityRegistry;
pub use marker_registry::{get_marker, list_markers, upsert_marker, Marker, MarkerKind};
pub use project_meta::{read_project_id, write_project_meta, ProjectMeta};
pub use record_log::RecordLog;
pub use zip_registry::{
    create_zip, get_zip, list_zips, update_zip_status, ZipKind, ZipRequest, ZipStatus,
};

use std::path::{Path, PathBuf};

use ooo_types::{
    ContentHash, NativeRef, NodeId, OooError, ProjectId, Record, RecordId, Result, TimelineId,
};

/// Facade for one OOO project: record log, geometry pool, identity registry.
pub struct ProjectStore {
    pub project_id: ProjectId,
    project_dir: PathBuf,
    log: RecordLog,
    pool: GeometryPool,
    registry: IdentityRegistry,
}

impl ProjectStore {
    /// Create a new project directory with `project.json` and empty stores.
    pub fn init(project_dir: &Path, project_id: ProjectId) -> Result<Self> {
        std::fs::create_dir_all(project_dir)?;
        write_project_meta(project_dir, &project_id)?;
        Self::open(project_dir, project_id)
    }

    pub fn open(project_dir: &Path, project_id: ProjectId) -> Result<Self> {
        std::fs::create_dir_all(project_dir)?;
        if read_project_id(project_dir)?.is_none() {
            write_project_meta(project_dir, &project_id)?;
        }
        let stored_id = read_project_id(project_dir)?.unwrap_or(project_id.clone());
        if stored_id != project_id {
            return Err(OooError::ProjectIdMismatch);
        }
        let log_path = project_dir.join("records.jsonl");
        Ok(Self {
            project_id: stored_id,
            project_dir: project_dir.to_path_buf(),
            log: RecordLog::open(log_path)?,
            pool: GeometryPool::open(&project_dir.join("pool"))?,
            registry: IdentityRegistry::open(&project_dir.join("registry"))?,
        })
    }

    pub fn append(&mut self, record: Record) -> Result<RecordId> {
        if record.project_id != self.project_id {
            return Err(OooError::ProjectIdMismatch);
        }
        for pred in &record.predecessors {
            if self.log.contains(pred) {
                continue;
            }
            if self.log.is_empty()
                && record.predecessors.len() == 1
                && pred == &record.id
            {
                continue;
            }
            return Err(OooError::PredecessorNotFound(pred.clone()));
        }
        let id = record.id.clone();
        self.log.append(record)?;
        Ok(id)
    }

    pub fn get(&self, id: &RecordId) -> Result<Option<Record>> {
        self.log.get(id)
    }

    pub fn list_timeline(&self, timeline_id: &TimelineId) -> Result<Vec<Record>> {
        self.log.list_timeline(timeline_id)
    }

    pub fn head(&self, timeline_id: &TimelineId) -> Option<RecordId> {
        self.log.head(timeline_id)
    }

    pub fn timelines(&self) -> Vec<(TimelineId, RecordId)> {
        self.log.timelines()
    }

    pub fn pool_has(&self, content_hash: &ContentHash) -> Result<bool> {
        self.pool.has(content_hash)
    }

    pub fn pool_put(&self, content_hash: &ContentHash, bytes: &[u8]) -> Result<()> {
        self.pool.put(content_hash, bytes)
    }

    pub fn pool_get(&self, content_hash: &ContentHash) -> Result<Vec<u8>> {
        self.pool.get(content_hash)
    }

    pub fn resolve_node(&mut self, native_ref: &str) -> Result<NodeId> {
        self.registry.resolve(native_ref)
    }

    pub fn lookup_node(&self, native_ref: &str) -> Option<&NodeId> {
        self.registry.get(native_ref)
    }

    pub fn node_map_for_tool(&self, tool_prefix: &str) -> std::collections::HashMap<NodeId, NativeRef> {
        self.registry.node_map_for_tool(tool_prefix)
    }

    pub fn project_dir(&self) -> &Path {
        &self.project_dir
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ooo_replay::replay_spatial;
    use ooo_types::{content_hash, Record};
    use std::path::PathBuf;

    fn fixture(name: &str) -> Record {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples")
            .join(name);
        let raw = std::fs::read_to_string(path).expect("fixture");
        serde_json::from_str(&raw).expect("parse fixture")
    }

    fn temp_project() -> (tempfile::TempDir, ProjectId) {
        let dir = tempfile::tempdir().expect("tempdir");
        (dir, "proj_01JYPROJ0001".to_string())
    }

    fn rec(id: &str, timeline: &str, pred: &str) -> Record {
        let json = format!(
            r#"{{
              "id": "{id}",
              "project_id": "proj_01JYPROJ0001",
              "timeline_id": "{timeline}",
              "predecessors": ["{pred}"],
              "timestamp": "2026-06-10T14:00:00Z",
              "transaction": {{ "kind": "atomic", "label": "{id}" }},
              "provenance": {{ "actor": "test", "tool": "rhino" }},
              "status": "confirmed"
            }}"#
        );
        serde_json::from_str(&json).expect("parse rec")
    }

    /// A branch (new timeline) must inherit shared history up to its fork point and leave the trunk intact.
    #[test]
    fn branch_inherits_shared_history_and_leaves_trunk_intact() {
        let (dir, project_id) = temp_project();
        let mut store = ProjectStore::open(dir.path(), project_id).unwrap();

        // genesis → a → b → c on the trunk.
        store.append(rec("rec_genesis", "tl_main", "rec_genesis")).unwrap();
        store.append(rec("rec_a", "tl_main", "rec_genesis")).unwrap();
        store.append(rec("rec_b", "tl_main", "rec_a")).unwrap();
        store.append(rec("rec_c", "tl_main", "rec_b")).unwrap();

        // Fork from a: branch d on its own timeline.
        store.append(rec("rec_d", "tl_branch1", "rec_a")).unwrap();

        // Trunk untouched: head still c, full chain genesis→a→b→c.
        assert_eq!(store.head(&"tl_main".to_string()).as_deref(), Some("rec_c"));
        let main: Vec<String> = store
            .list_timeline(&"tl_main".to_string())
            .unwrap()
            .iter()
            .map(|r| r.id.clone())
            .collect();
        assert_eq!(main, vec!["rec_genesis", "rec_a", "rec_b", "rec_c"]);

        // Branch inherits genesis→a, then its own d, and does NOT pull in b/c.
        let branch: Vec<String> = store
            .list_timeline(&"tl_branch1".to_string())
            .unwrap()
            .iter()
            .map(|r| r.id.clone())
            .collect();
        assert_eq!(branch, vec!["rec_genesis", "rec_a", "rec_d"]);

        // Both branches are enumerable.
        let tls: Vec<String> = store.timelines().into_iter().map(|(t, _)| t).collect();
        assert!(tls.contains(&"tl_main".to_string()));
        assert!(tls.contains(&"tl_branch1".to_string()));
    }

    #[test]
    fn rejects_missing_predecessor() {
        let (dir, project_id) = temp_project();
        let mut store = ProjectStore::open(dir.path(), project_id).unwrap();
        let record = fixture("record-minimal.json");
        let err = store.append(record).unwrap_err();
        assert!(matches!(err, OooError::PredecessorNotFound(_)));
    }

    #[test]
    fn append_chain_and_replay_spatial() {
        let (dir, project_id) = temp_project();
        let mut store = ProjectStore::open(dir.path(), project_id.clone()).unwrap();

        let bootstrap = fixture("bootstrap-record.json");
        let genesis = fixture("genesis-record.json");
        let moved = fixture("record-minimal.json");

        store.append(bootstrap).unwrap();
        store.append(genesis).unwrap();
        store.append(moved.clone()).unwrap();

        assert_eq!(store.head(&"tl_main".to_string()).as_deref(), Some(moved.id.as_str()));

        let records = store.list_timeline(&"tl_main".to_string()).unwrap();
        assert_eq!(records.len(), 3);

        let config = replay_spatial(&records);
        let t = config.transforms.get("node_wall_north_42").unwrap();
        assert_eq!(t.matrix[12], 2.0);
    }

    #[test]
    fn persists_across_reopen() {
        let (dir, project_id) = temp_project();
        let path = dir.path().to_path_buf();

        {
            let mut store = ProjectStore::open(&path, project_id.clone()).unwrap();
            store.append(fixture("bootstrap-record.json")).unwrap();
            store.append(fixture("genesis-record.json")).unwrap();
            store.append(fixture("record-minimal.json")).unwrap();
        }

        let store = ProjectStore::open(&path, project_id).unwrap();
        let records = store.list_timeline(&"tl_main".to_string()).unwrap();
        assert_eq!(records.len(), 3);
    }

    #[test]
    fn init_writes_project_json() {
        let dir = tempfile::tempdir().unwrap();
        let id = "proj_test_init".to_string();
        let store = ProjectStore::init(dir.path(), id.clone()).unwrap();
        assert_eq!(store.project_id, id);
        assert!(dir.path().join("project.json").is_file());
        assert!(dir.path().join("pool").is_dir());
        assert!(dir.path().join("registry").is_dir());
    }

    #[test]
    fn pool_round_trip_via_store() {
        let dir = tempfile::tempdir().unwrap();
        let store = ProjectStore::init(dir.path(), "proj_pool".to_string()).unwrap();
        let bytes = b"mesh-payload";
        let hash = content_hash(bytes);
        store.pool_put(&hash, bytes).unwrap();
        assert!(store.pool_has(&hash).unwrap());
        assert_eq!(store.pool_get(&hash).unwrap(), bytes);
    }

    #[test]
    fn identity_resolve_via_store() {
        let dir = tempfile::tempdir().unwrap();
        let mut store = ProjectStore::init(dir.path(), "proj_id".to_string()).unwrap();
        let n1 = store.resolve_node("rhino:obj-1").unwrap();
        let n2 = store.resolve_node("rhino:obj-1").unwrap();
        assert_eq!(n1, n2);
    }
}
