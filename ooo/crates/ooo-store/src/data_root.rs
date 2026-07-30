use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use ooo_types::{ProjectId, Result};

use crate::ProjectStore;

/// On-disk layout for all projects: `{root}/projects/{project_id}/`.
#[derive(Clone)]
pub struct DataRoot {
    root: PathBuf,
    open: Arc<Mutex<HashMap<ProjectId, Arc<Mutex<ProjectStore>>>>>,
}

impl DataRoot {
    pub fn new(root: impl AsRef<Path>) -> Result<Self> {
        let root = root.as_ref().to_path_buf();
        std::fs::create_dir_all(root.join("projects"))?;
        Ok(Self {
            root,
            open: Arc::new(Mutex::new(HashMap::new())),
        })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn project_dir(&self, project_id: &str) -> PathBuf {
        self.root.join("projects").join(project_id)
    }

    pub fn with_project<F, T>(&self, project_id: &str, f: F) -> Result<T>
    where
        F: FnOnce(&mut ProjectStore) -> Result<T>,
    {
        let store = self.open_store(project_id)?;
        let mut guard = store.lock().expect("project store lock");
        f(&mut guard)
    }

    pub fn with_project_read<F, T>(&self, project_id: &str, f: F) -> Result<T>
    where
        F: FnOnce(&ProjectStore) -> Result<T>,
    {
        let store = self.open_store(project_id)?;
        let guard = store.lock().expect("project store lock");
        f(&guard)
    }

    fn open_store(&self, project_id: &str) -> Result<Arc<Mutex<ProjectStore>>> {
        let mut map = self.open.lock().expect("data root lock");
        if let Some(store) = map.get(project_id) {
            return Ok(Arc::clone(store));
        }
        let dir = self.project_dir(project_id);
        if !dir.join("project.json").is_file() {
            return Err(ooo_types::OooError::ProjectNotFound(project_id.to_string()));
        }
        let store = Arc::new(Mutex::new(ProjectStore::open(
            &dir,
            project_id.to_string(),
        )?));
        map.insert(project_id.to_string(), Arc::clone(&store));
        Ok(store)
    }

    pub fn create_project(&self, project_id: ProjectId) -> Result<()> {
        if self.project_exists(&project_id) {
            return Err(ooo_types::OooError::ProjectExists(project_id));
        }
        let dir = self.project_dir(&project_id);
        let store = ProjectStore::init(&dir, project_id.clone())?;
        self.open
            .lock()
            .expect("data root lock")
            .insert(project_id, Arc::new(Mutex::new(store)));
        Ok(())
    }

    pub fn project_exists(&self, project_id: &str) -> bool {
        self.project_dir(project_id).join("project.json").is_file()
    }

    pub fn project_path(&self, project_id: &str) -> PathBuf {
        self.project_dir(project_id)
    }
}
