use serde::{Deserialize, Serialize};

pub type ProjectId = String;
pub type TimelineId = String;
pub type RecordId = String;
pub type NodeId = String;
pub type NativeRef = String;
pub type ContentHash = String;

/// Mint a new OOO-owned NodeId.
pub fn mint_node_id() -> NodeId {
    format!("node_{}", ulid::Ulid::new())
}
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

pub type RelationId = String;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum GeometricClass {
    Solid,
    Shell,
    Surface,
    Curve,
    Profile,
    #[serde(rename = "mesh-closed")]
    MeshClosed,
    #[serde(rename = "mesh-open")]
    MeshOpen,
    Point,
    Annotation,
    Assembly,
    Instance,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RelationKind {
    Contains,
    Instances,
    References,
    Constrains,
    Annotates,
    Drives,
    #[serde(rename = "split_from")]
    SplitFrom,
    #[serde(rename = "merged_into")]
    MergedInto,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ChangeClass {
    Created,
    Removed,
    Moved,
    Resized,
    Deformed,
    Retopologized,
    Replaced,
    #[serde(rename = "MATERIAL_ONLY")]
    MaterialOnly,
    #[serde(rename = "RELATION_ONLY")]
    RelationOnly,
    #[serde(rename = "MOVED_DEFORMED")]
    MovedDeformed,
}
