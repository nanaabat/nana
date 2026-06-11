use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::deltas::{ChangeSummary, RecordDeltas};
use crate::ids::{
    ActorRef, ProjectId, RecordId, SessionRef, TimelineId, ToolRef, TransactionKind,
};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Transaction {
    pub kind: TransactionKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Provenance {
    pub actor: ActorRef,
    pub tool: ToolRef,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session: Option<SessionRef>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub import_ref: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RecordStatus {
    Confirmed,
    PendingBlobs,
    ReconciliationConflict,
}

impl Default for RecordStatus {
    fn default() -> Self {
        Self::Confirmed
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Record {
    pub id: RecordId,
    pub project_id: ProjectId,
    pub timeline_id: TimelineId,
    pub predecessors: Vec<RecordId>,
    pub timestamp: DateTime<Utc>,
    pub transaction: Transaction,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub deltas: Option<RecordDeltas>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub change_summary: Option<Vec<ChangeSummary>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub memory: Option<Value>,
    pub provenance: Provenance,
    #[serde(default)]
    pub status: RecordStatus,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub pending_blobs: Vec<String>,
}

impl Record {
    pub fn from_json_str(s: &str) -> crate::Result<Self> {
        Ok(serde_json::from_str(s)?)
    }

    pub fn to_json_pretty(&self) -> crate::Result<String> {
        Ok(serde_json::to_string_pretty(self)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn fixture(name: &str) -> String {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples")
            .join(name);
        std::fs::read_to_string(root).expect("read fixture")
    }

    #[test]
    fn round_trip_bootstrap_and_genesis() {
        for name in ["bootstrap-record.json", "genesis-record.json"] {
            let raw = fixture(name);
            let record: Record = serde_json::from_str(&raw).expect("parse");
            let again: Record =
                serde_json::from_value(serde_json::to_value(&record).unwrap()).unwrap();
            assert_eq!(record.id, again.id);
        }
    }

    #[test]
    fn round_trip_record_minimal() {
        let raw = fixture("record-minimal.json");
        let record: Record = serde_json::from_str(&raw).expect("parse");
        assert_eq!(record.id, "rec_01JYWALLMOVE0001");
        assert!(record.deltas.as_ref().unwrap().spatial.is_some());
        let again = serde_json::to_value(&record).expect("serialize");
        let parsed: Record = serde_json::from_value(again).expect("re-parse");
        assert_eq!(record.id, parsed.id);
        assert_eq!(record.deltas, parsed.deltas);
    }
}
