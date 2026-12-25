//! A project: its files, and the feature map in bakery.toml.

use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::{fs, path::Path};

const SKIP: [&str; 6] = [
    "node_modules",
    "target",
    "venv",
    "__pycache__",
    "dist",
    "build",
];

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct Map {
    /// Folders the map covers. Empty means the whole project.
    #[serde(default)]
    pub covers: Vec<String>,
    #[serde(default, rename = "feature")]
    pub features: Vec<Feature>,
    #[serde(default, rename = "allow")]
    pub allowed: Vec<Allow>,
}

/// An exception. It lives in the map, where a person reviews it, and must say why.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Allow {
    pub rule: String,
    pub path: String,
    #[allow(dead_code)] // Required so nobody can leave it out. Read by people.
    pub because: String,
}

impl Map {
    pub fn allows(&self, rule: &str, file: &str) -> bool {
        self.allowed
            .iter()
            .any(|a| a.rule == rule && covers(&a.path, file))
    }
}

/// A path ending in / covers everything under it. Any other path covers one file.
fn covers(path: &str, file: &str) -> bool {
    file == path || (path.ends_with('/') && file.starts_with(path))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Feature {
    pub name: String,
    #[allow(dead_code)] // For people and agents. The checker never reads it.
    pub does: String,
    pub owns: Vec<String>,
    #[serde(default)]
    pub uses: Vec<String>,
    /// Files other features may import. Empty means every file is open.
    #[serde(default)]
    pub front_door: Vec<String>,
}

pub struct Project {
    pub files: BTreeMap<String, String>,
    pub map: Map,
}

impl Project {
    /// Reads a real folder from disk.
    pub fn from_folder(root: &Path) -> Result<Project, String> {
        let mut files = BTreeMap::new();
        collect(root, root, &mut files)?;
        Project::new(files)
    }

    /// Reads a recipe's example. `# file: path` starts each file.
    pub fn from_example(text: &str) -> Result<Project, String> {
        let mut files: BTreeMap<String, String> = BTreeMap::new();
        let mut current = "example.py".to_string();
        for line in text.trim_start().lines() {
            if let Some(path) = line.strip_prefix("# file: ") {
                current = path.trim().to_string();
                files.entry(current.clone()).or_default();
            } else {
                let file = files.entry(current.clone()).or_default();
                file.push_str(line);
                file.push('\n');
            }
        }
        Project::new(files)
    }

    fn new(files: BTreeMap<String, String>) -> Result<Project, String> {
        let map: Map = match files.get("bakery.toml") {
            Some(text) => toml::from_str(text).map_err(|e| format!("bakery.toml: {e}"))?,
            None => Map::default(),
        };
        let names: BTreeSet<&str> = map.features.iter().map(|f| f.name.as_str()).collect();
        for feature in &map.features {
            for used in &feature.uses {
                if !names.contains(used.as_str()) {
                    return Err(format!(
                        "bakery.toml: {} uses {used}, which is not a feature",
                        feature.name
                    ));
                }
            }
        }
        Ok(Project { files, map })
    }

    /// The feature that owns a file. The longest matching path wins.
    pub fn owner(&self, file: &str) -> Option<&Feature> {
        self.map
            .features
            .iter()
            .filter_map(|f| {
                f.owns
                    .iter()
                    .filter(|o| covers(o, file))
                    .map(|o| o.len())
                    .max()
                    .map(|n| (n, f))
            })
            .max_by_key(|(length, _)| *length)
            .map(|(_, feature)| feature)
    }

    pub fn covered(&self, file: &str) -> bool {
        file.ends_with(".py")
            && (self.map.covers.is_empty() || self.map.covers.iter().any(|c| covers(c, file)))
    }
}

fn collect(root: &Path, folder: &Path, files: &mut BTreeMap<String, String>) -> Result<(), String> {
    let entries = fs::read_dir(folder).map_err(|e| format!("{}: {e}", folder.display()))?;
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        if kind.is_dir() {
            if !name.starts_with('.') && !SKIP.contains(&name.as_str()) {
                collect(root, &path, files)?;
            }
        } else if kind.is_file()
            && (name.ends_with(".py") || (name == "bakery.toml" && folder == root))
        {
            let text = fs::read(&path).map_err(|e| format!("{}: {e}", path.display()))?;
            let relative = path.strip_prefix(root).unwrap_or(&path);
            files.insert(
                relative.to_string_lossy().replace('\\', "/"),
                String::from_utf8_lossy(&text).to_string(),
            );
        }
    }
    Ok(())
}
