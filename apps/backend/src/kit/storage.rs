//! Minimal local-volume file storage with path-traversal protection.
//! Ready for upcoming MCP File Uploads and service-local media/exports.

#![allow(dead_code)]

use std::path::{Component, Path, PathBuf};

use anyhow::{Result, bail};

#[derive(Clone, Debug)]
pub struct LocalStorage {
    root: PathBuf,
}

impl LocalStorage {
    pub fn new(root: impl Into<PathBuf>) -> Result<Self> {
        let root = root.into();
        std::fs::create_dir_all(&root)?;
        Ok(Self { root })
    }

    pub fn put(&self, key: &str, bytes: &[u8]) -> Result<PathBuf> {
        let path = self.resolve(key)?;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(&path, bytes)?;
        Ok(path)
    }

    pub fn get(&self, key: &str) -> Result<Option<Vec<u8>>> {
        let path = self.resolve(key)?;
        if !path.exists() {
            return Ok(None);
        }
        Ok(Some(std::fs::read(path)?))
    }

    pub fn delete(&self, key: &str) -> Result<bool> {
        let path = self.resolve(key)?;
        if !path.exists() {
            return Ok(false);
        }
        std::fs::remove_file(path)?;
        Ok(true)
    }

    fn resolve(&self, key: &str) -> Result<PathBuf> {
        if key.is_empty() {
            bail!("storage key must not be empty");
        }
        let rel = Path::new(key);
        for comp in rel.components() {
            if !matches!(comp, Component::Normal(_)) {
                bail!("invalid storage key: {key}");
            }
        }
        Ok(self.root.join(rel))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_path_traversal() {
        let dir = std::env::temp_dir().join("mstack-storage-test");
        let store = LocalStorage::new(&dir).unwrap();
        assert!(store.put("../escape.txt", b"x").is_err());
        assert!(store.put("/abs/path", b"x").is_err());
        assert!(store.put("images/logo.png", b"png").is_ok());
        assert_eq!(store.get("images/logo.png").unwrap(), Some(b"png".to_vec()));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
