use std::path::Path;

use ooo_types::{ProjectId, Result};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ProjectMeta {
    pub project_id: ProjectId,
}

pub fn write_project_meta(project_dir: &Path, project_id: &ProjectId) -> Result<()> {
    let meta = ProjectMeta {
        project_id: project_id.clone(),
    };
    let raw = serde_json::to_string_pretty(&meta)?;
    std::fs::write(project_dir.join("project.json"), raw)?;
    Ok(())
}

pub fn read_project_id(project_dir: &Path) -> Result<Option<ProjectId>> {
    let path = project_dir.join("project.json");
    if !path.is_file() {
        return Ok(None);
    }
    let raw = std::fs::read_to_string(path)?;
    let meta: ProjectMeta = serde_json::from_str(&raw)?;
    Ok(Some(meta.project_id))
}
