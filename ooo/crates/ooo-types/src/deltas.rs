use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::configuration::Relation;
use crate::descriptor::GeometryDescriptor;
use crate::geometry::GeometryRef;
use crate::ids::{ChangeClass, GeometricClass, NodeId, RelationId};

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

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GeometryEntityCreated {
    pub node_id: NodeId,
    pub kind: String,
    pub class: GeometricClass,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geometry: Option<GeometryRef>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub descriptor: Option<GeometryDescriptor>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GeometryEntityModified {
    pub node_id: NodeId,
    pub old_ref: GeometryRef,
    pub new_ref: GeometryRef,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub descriptor_before: Option<GeometryDescriptor>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub descriptor_after: Option<GeometryDescriptor>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct GeometryDelta {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub created: Vec<GeometryEntityCreated>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub removed: Vec<NodeId>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub modified: Vec<GeometryEntityModified>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MaterialPropertyChange {
    pub node_id: NodeId,
    pub property: String,
    pub old_value: Value,
    pub new_value: Value,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MaterialDelta {
    pub modified: Vec<MaterialPropertyChange>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RelationModified {
    pub relation_id: RelationId,
    pub field: String,
    pub old_value: Value,
    pub new_value: Value,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct RelationDelta {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub added: Vec<Relation>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub removed: Vec<RelationId>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub modified: Vec<RelationModified>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct RecordDeltas {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geometry: Option<GeometryDelta>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub material: Option<MaterialDelta>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spatial: Option<SpatialDelta>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relation: Option<RelationDelta>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ChangeSummary {
    pub node_id: NodeId,
    pub class: ChangeClass,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub channels_changed: Vec<String>,
}
