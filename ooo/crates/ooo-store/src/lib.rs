mod record_log;

pub use record_log::RecordLog;

use ooo_types::{OooError, ProjectId, Record, RecordId, Result, TimelineId};

/// Append-only record store for one project (Step 0 — JSONL backend).
pub struct ProjectStore {
    pub project_id: ProjectId,
    log: RecordLog,
}

impl ProjectStore {
    pub fn open(project_dir: &std::path::Path, project_id: ProjectId) -> Result<Self> {
        std::fs::create_dir_all(project_dir)?;
        let log_path = project_dir.join("records.jsonl");
        Ok(Self {
            project_id,
            log: RecordLog::open(log_path)?,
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
            // Genesis bootstrap: first record may self-reference as causal root.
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
}

#[cfg(test)]
mod tests {
    use super::*;
    use ooo_replay::replay_spatial;
    use ooo_types::Record;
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
}
