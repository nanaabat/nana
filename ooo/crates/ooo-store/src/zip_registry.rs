//! Zip / rejoin proposals persisted beside a project.
//! Same-vault Zip ≈ Marriage (child timeline → parent).
//! Cross-vault Zip ≈ fork child vault proposes history back to parent vault.

use std::fs;
use std::path::Path;

use ooo_types::{OooError, ProjectId, RecordId, Result, TimelineId};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ZipKind {
    /// Intra-vault: child timeline → parent timeline (Rhino Marriage).
    Marriage,
    /// Cross-vault: forked vault → fork parent vault.
    CrossVault,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ZipStatus {
    Open,
    Accepted,
    Declined,
    Conflicted,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZipRequest {
    pub id: String,
    pub kind: ZipKind,
    pub status: ZipStatus,
    /// Vault that owns this registry file (parent for cross-vault; same vault for marriage).
    pub host_project_id: ProjectId,
    /// Child vault for cross-vault zips (None for marriage).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_project_id: Option<ProjectId>,
    pub child_timeline_id: TimelineId,
    pub parent_timeline_id: TimelineId,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fork_record_id: Option<RecordId>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub child_head: Option<RecordId>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent_base: Option<RecordId>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub result_head: Option<RecordId>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
    pub created_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resolved_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct ZipFile {
    zips: Vec<ZipRequest>,
}

fn path(project_dir: &Path) -> std::path::PathBuf {
    project_dir.join("zips.json")
}

fn read_file(project_dir: &Path) -> Result<ZipFile> {
    let p = path(project_dir);
    if !p.is_file() {
        return Ok(ZipFile::default());
    }
    let raw = fs::read_to_string(&p).map_err(OooError::Io)?;
    serde_json::from_str(&raw).map_err(OooError::Serde)
}

fn write_file(project_dir: &Path, file: &ZipFile) -> Result<()> {
    let raw = serde_json::to_string_pretty(file).map_err(OooError::Serde)?;
    fs::write(path(project_dir), raw).map_err(OooError::Io)?;
    Ok(())
}

pub fn list_zips(project_dir: &Path) -> Result<Vec<ZipRequest>> {
    Ok(read_file(project_dir)?.zips)
}

pub fn create_zip(project_dir: &Path, mut zip: ZipRequest) -> Result<ZipRequest> {
    let mut file = read_file(project_dir)?;
    if zip.id.trim().is_empty() {
        use std::time::{SystemTime, UNIX_EPOCH};
        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        zip.id = format!("zip_{secs}_{}", file.zips.len() + 1);
    }
    if file.zips.iter().any(|z| z.id == zip.id) {
        return Err(OooError::ProjectExists(zip.id));
    }
    file.zips.push(zip.clone());
    write_file(project_dir, &file)?;
    Ok(zip)
}

pub fn get_zip(project_dir: &Path, zip_id: &str) -> Result<Option<ZipRequest>> {
    Ok(read_file(project_dir)?
        .zips
        .into_iter()
        .find(|z| z.id == zip_id))
}

pub fn update_zip_status(
    project_dir: &Path,
    zip_id: &str,
    status: ZipStatus,
    result_head: Option<RecordId>,
) -> Result<ZipRequest> {
    let mut file = read_file(project_dir)?;
    let idx = file
        .zips
        .iter()
        .position(|z| z.id == zip_id)
        .ok_or_else(|| OooError::RecordNotFound(zip_id.to_string()))?;
    let zip = &mut file.zips[idx];
    zip.status = status;
    if let Some(head) = result_head {
        zip.result_head = Some(head);
    }
    zip.resolved_at = Some(chrono_lite_now());
    let out = zip.clone();
    write_file(project_dir, &file)?;
    Ok(out)
}

fn chrono_lite_now() -> String {
    // Keep Core free of chrono crate weight: RFC3339-ish UTC from system clock.
    use std::time::{SystemTime, UNIX_EPOCH};
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{secs}")
}
