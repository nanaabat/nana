use serde::{Deserialize, Serialize};

use crate::ContentHash;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum GeometryFormat {
    OooMeshV1,
    OooCurveV1,
    OooProfileV1,
    OooBrepV1,
    /// Native Rhino File3dm byte stream (round-trips geometry + attributes for Rhino Land/rebuild).
    OooRhino3dmV1,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Aabb {
    pub min: [f64; 3],
    pub max: [f64; 3],
    #[serde(skip_serializing_if = "Option::is_none")]
    pub approximate: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GeometryRef {
    pub content_hash: ContentHash,
    pub format: GeometryFormat,
    pub byte_length: u64,
    pub bounds: Aabb,
    pub precision: f64,
}
