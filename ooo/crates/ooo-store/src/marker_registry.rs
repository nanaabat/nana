//! Echo Seal / Marker registry (protocol create_marker). Pins a tip record as durable.

use std::fs;
use std::path::Path;

use ooo_types::{OooError, ProjectId, RecordId, Result};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MarkerKind {
    EchoSeal,
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Marker {
    pub id: String,
    pub project_id: ProjectId,
    pub record_id: RecordId,
    pub name: String,
    #[serde(default)]
    pub kind: MarkerKind,
    /// When true, this tip should be retained for Seal / Open Exact / Compare.
    #[serde(default = "default_true")]
    pub pin: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeline_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    pub created_at: String,
}

fn default_true() -> bool {
    true
}

impl Default for MarkerKind {
    fn default() -> Self {
        MarkerKind::EchoSeal
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct MarkerFile {
    markers: Vec<Marker>,
}

fn path(project_dir: &Path) -> std::path::PathBuf {
    project_dir.join("markers.json")
}

fn read_file(project_dir: &Path) -> Result<MarkerFile> {
    let p = path(project_dir);
    if !p.is_file() {
        return Ok(MarkerFile::default());
    }
    let raw = fs::read_to_string(&p).map_err(OooError::Io)?;
    serde_json::from_str(&raw).map_err(OooError::Serde)
}

fn write_file(project_dir: &Path, file: &MarkerFile) -> Result<()> {
    let raw = serde_json::to_string_pretty(file).map_err(OooError::Serde)?;
    fs::write(path(project_dir), raw).map_err(OooError::Io)?;
    Ok(())
}

pub fn list_markers(project_dir: &Path) -> Result<Vec<Marker>> {
    Ok(read_file(project_dir)?.markers)
}

/// Upsert by (project, record_id): rename/repin if the tip was already marked.
pub fn upsert_marker(project_dir: &Path, mut marker: Marker) -> Result<Marker> {
    let mut file = read_file(project_dir)?;
    if marker.id.trim().is_empty() {
        use std::time::{SystemTime, UNIX_EPOCH};
        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        marker.id = format!("mkr_{secs}_{}", file.markers.len() + 1);
    }
    if let Some(idx) = file
        .markers
        .iter()
        .position(|m| m.record_id == marker.record_id)
    {
        let existing = &mut file.markers[idx];
        existing.name = marker.name.clone();
        existing.kind = marker.kind.clone();
        existing.pin = marker.pin;
        existing.timeline_id = marker.timeline_id.clone();
        existing.description = marker.description.clone();
        let out = existing.clone();
        write_file(project_dir, &file)?;
        return Ok(out);
    }
    file.markers.push(marker.clone());
    write_file(project_dir, &file)?;
    Ok(marker)
}

pub fn get_marker(project_dir: &Path, marker_id: &str) -> Result<Option<Marker>> {
    Ok(read_file(project_dir)?
        .markers
        .into_iter()
        .find(|m| m.id == marker_id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upsert_and_list() {
        let dir = tempfile::tempdir().unwrap();
        let m = upsert_marker(
            dir.path(),
            Marker {
                id: String::new(),
                project_id: "proj_1".into(),
                record_id: "rec_a".into(),
                name: "Freeze".into(),
                kind: MarkerKind::EchoSeal,
                pin: true,
                timeline_id: Some("tl_main".into()),
                description: None,
                created_at: "2026-07-21T00:00:00Z".into(),
            },
        )
        .unwrap();
        assert!(m.id.starts_with("mkr_"));
        assert_eq!(list_markers(dir.path()).unwrap().len(), 1);
        let again = upsert_marker(
            dir.path(),
            Marker {
                id: String::new(),
                project_id: "proj_1".into(),
                record_id: "rec_a".into(),
                name: "Freeze 2".into(),
                kind: MarkerKind::EchoSeal,
                pin: true,
                timeline_id: Some("tl_main".into()),
                description: None,
                created_at: "2026-07-21T00:00:00Z".into(),
            },
        )
        .unwrap();
        assert_eq!(again.name, "Freeze 2");
        assert_eq!(list_markers(dir.path()).unwrap().len(), 1);
    }
}
