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
            if !self.log.contains(pred) {
                return Err(OooError::PredecessorNotFound(pred.clone()));
            }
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
