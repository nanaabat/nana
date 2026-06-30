use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::deltas::Transform;
use crate::descriptor::GeometryDescriptor;
use crate::geometry::GeometryRef;
use crate::ids::{
    GeometricClass, NodeId, RecordId, RelationId, RelationKind,
};

pub const CONFIG_SCHEMA_VERSION: &str = "0.1.0-draft";

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct AppearanceRef {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub material_id: Option<String>,
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub properties: HashMap<String, Value>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
pub enum GeometrySource {
    Buffer { r#ref: GeometryRef },
    Parametric {
        parametric: Value,
        committed: GeometryRef,
    },
    Hybrid {
        parametric: Value,
        r#ref: GeometryRef,
    },
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SpatialEntity {
    pub node_id: NodeId,
    pub kind: String,
    pub class: GeometricClass,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub descriptor: Option<GeometryDescriptor>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geometry: Option<GeometrySource>,
    #[serde(default)]
    pub appearance: AppearanceRef,
    pub transform: Transform,
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub attributes: HashMap<String, Value>,
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub native_refs: HashMap<String, String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub removed: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Relation {
    pub id: RelationId,
    pub r#type: RelationKind,
    pub source: NodeId,
    pub target: NodeId,
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub params: HashMap<String, Value>,
}

/// Materialized project state at a point in time.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Configuration {
    pub schema_version: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub record_id: Option<RecordId>,
    pub entities: Vec<SpatialEntity>,
    pub relations: Vec<Relation>,
}

impl Default for Configuration {
    fn default() -> Self {
        Self {
            schema_version: CONFIG_SCHEMA_VERSION.to_string(),
            record_id: None,
            entities: Vec::new(),
            relations: Vec::new(),
        }
    }
}

impl Configuration {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn entity_map(&self) -> HashMap<&NodeId, &SpatialEntity> {
        self.entities
            .iter()
            .filter(|e| !e.removed)
            .map(|e| (&e.node_id, e))
            .collect()
    }

    pub fn get_entity(&self, node_id: &str) -> Option<&SpatialEntity> {
        self.entities
            .iter()
            .find(|e| e.node_id == node_id && !e.removed)
    }

    pub fn get_entity_mut(&mut self, node_id: &str) -> Option<&mut SpatialEntity> {
        self.entities
            .iter_mut()
            .find(|e| e.node_id == node_id && !e.removed)
    }

    pub fn upsert_entity(&mut self, entity: SpatialEntity) {
        if let Some(existing) = self
            .entities
            .iter_mut()
            .find(|e| e.node_id == entity.node_id)
        {
            *existing = entity;
        } else {
            self.entities.push(entity);
        }
    }
}

impl Transform {
    pub fn identity() -> Self {
        Self {
            matrix: vec![
                1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0,
            ],
        }
    }

    /// Apply row-major 4×4 transform to a 3D point.
    pub fn apply_point(&self, p: [f64; 3]) -> [f64; 3] {
        let m = &self.matrix;
        [
            m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
            m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
            m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
        ]
    }
}
