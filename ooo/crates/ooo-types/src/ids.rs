use serde::{Deserialize, Serialize};

pub type ProjectId = String;
pub type TimelineId = String;
pub type RecordId = String;
pub type NodeId = String;
pub type ContentHash = String;
pub type ActorRef = String;
pub type ToolRef = String;
pub type SessionRef = String;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TransactionKind {
    Atomic,
    #[serde(rename = "macro")]
    Macro,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ChangeClass {
    Moved,
    Resized,
    Retyped,
    Created,
    Removed,
    MaterialChanged,
    RelationChanged,
}
