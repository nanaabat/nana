use sha2::{Digest, Sha256};

use crate::{ContentHash, OooError, Result};

/// Compute OOO content hash: `sha256:` + lowercase hex of canonical bytes.
pub fn content_hash(bytes: &[u8]) -> ContentHash {
    let digest = Sha256::digest(bytes);
    format!("sha256:{}", hex::encode(digest))
}

pub fn verify_content_hash(declared: &str, bytes: &[u8]) -> Result<()> {
    let actual = content_hash(bytes);
    if declared == actual {
        Ok(())
    } else {
        Err(OooError::BlobHashMismatch {
            expected: declared.to_string(),
            actual,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_is_stable() {
        let h = content_hash(b"ooo-mesh-v1");
        assert!(h.starts_with("sha256:"));
        assert_eq!(h.len(), 7 + 64);
    }
}
