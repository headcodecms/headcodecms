//! MCP Skills loader (SEP-2640 / `rmcp` `skills-fs`).
//! Serves `SKILL.md` directories straight from the service with SHA-256 verification.

use std::{path::Path, sync::Arc};

use anyhow::Result;
use rmcp::handler::server::skill_catalog::SkillCatalog;

/// Loads skills from `dir` if it exists; returns `None` when the service ships no skills yet.
pub fn load(dir: impl AsRef<Path>) -> Result<Option<Arc<SkillCatalog>>> {
    let path = dir.as_ref();
    if !path.is_dir() {
        return Ok(None);
    }
    Ok(Some(Arc::new(SkillCatalog::from_dir(path)?)))
}
