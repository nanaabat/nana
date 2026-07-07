use std::path::{Path, PathBuf};

use ooo_types::{verify_content_hash, OooError, Result};

/// Content-addressed blob store (filesystem backend per `docs/storage.md`).
pub trait BlobStore {
    fn has(&self, content_hash: &str) -> Result<bool>;
    fn put(&self, content_hash: &str, bytes: &[u8]) -> Result<()>;
    fn get(&self, content_hash: &str) -> Result<Vec<u8>>;
}

#[derive(Debug, Clone)]
pub struct GeometryPool {
    root: PathBuf,
}

impl GeometryPool {
    pub fn open(pool_dir: &Path) -> Result<Self> {
        std::fs::create_dir_all(pool_dir)?;
        Ok(Self {
            root: pool_dir.to_path_buf(),
        })
    }

    fn blob_path(content_hash: &str) -> Result<PathBuf> {
        let hex = content_hash
            .strip_prefix("sha256:")
            .ok_or_else(|| OooError::BlobHashMismatch {
                expected: "sha256:<64 hex>".to_string(),
                actual: content_hash.to_string(),
            })?;
        if hex.len() < 2 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err(OooError::BlobHashMismatch {
                expected: "sha256:<64 hex>".to_string(),
                actual: content_hash.to_string(),
            });
        }
        let (shard, rest) = hex.split_at(2);
        Ok(PathBuf::from("sha256").join(shard).join(rest))
    }
}

impl BlobStore for GeometryPool {
    fn has(&self, content_hash: &str) -> Result<bool> {
        let path = self.root.join(Self::blob_path(content_hash)?);
        Ok(path.is_file())
    }

    fn put(&self, content_hash: &str, bytes: &[u8]) -> Result<()> {
        verify_content_hash(content_hash, bytes)?;
        let rel = Self::blob_path(content_hash)?;
        let path = self.root.join(&rel);
        if path.is_file() {
            return Ok(());
        }
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(path, bytes)?;
        Ok(())
    }

    fn get(&self, content_hash: &str) -> Result<Vec<u8>> {
        let path = self.root.join(Self::blob_path(content_hash)?);
        if !path.is_file() {
            return Err(OooError::BlobHashMismatch {
                expected: content_hash.to_string(),
                actual: "missing".to_string(),
            });
        }
        let bytes = std::fs::read(&path)?;
        verify_content_hash(content_hash, &bytes)?;
        Ok(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ooo_types::content_hash;

    #[test]
    fn put_get_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let pool = GeometryPool::open(dir.path()).unwrap();
        let bytes = b"ooo-mesh-v1-payload";
        let hash = content_hash(bytes);
        assert!(!pool.has(&hash).unwrap());
        pool.put(&hash, bytes).unwrap();
        assert!(pool.has(&hash).unwrap());
        assert_eq!(pool.get(&hash).unwrap(), bytes);
    }

    #[test]
    fn rejects_hash_mismatch() {
        let dir = tempfile::tempdir().unwrap();
        let pool = GeometryPool::open(dir.path()).unwrap();
        let err = pool
            .put("sha256:00", b"wrong")
            .unwrap_err();
        assert!(matches!(err, OooError::BlobHashMismatch { .. }));
    }

    #[test]
    fn put_is_idempotent() {
        let dir = tempfile::tempdir().unwrap();
        let pool = GeometryPool::open(dir.path()).unwrap();
        let bytes = b"same-bytes";
        let hash = content_hash(bytes);
        pool.put(&hash, bytes).unwrap();
        pool.put(&hash, bytes).unwrap();
        assert_eq!(pool.get(&hash).unwrap(), bytes);
    }
}
