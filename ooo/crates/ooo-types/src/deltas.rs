use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::ids::NodeId;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Transform {
    pub matrix: Vec<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SpatialMove {
    pub node_id: NodeId,
    pub old_transform: Transform,
    pub new_transform: Transform,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct SpatialDelta {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub moved: Vec<SpatialMove>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct RecordDeltas {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geometry: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub material: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spatial: Option<SpatialDelta>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relation: Option<Value>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ChangeSummary {
    pub node_id: NodeId,
    pub class: crate::ids::ChangeClass,
    pub channels_changed: Vec<String>,
}
