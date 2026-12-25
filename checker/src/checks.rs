//! Runs one rule on one project and returns what it found.

use crate::project::Project;
use crate::python::{Import, imports};
use crate::recipe::{Check, Rule};
use regex::Regex;
use std::collections::{BTreeMap, BTreeSet, VecDeque};

#[derive(Debug, PartialEq)]
pub struct Finding {
    pub file: String,
    pub line: usize,
    pub message: String,
}

pub fn run(rule: &Rule, project: &Project) -> Result<Vec<Finding>, String> {
    let mut found = find(rule, project)?;
    found.retain(|f| !project.map.allows(&rule.name, &f.file));
    found.dedup();
    Ok(found)
}

fn find(rule: &Rule, project: &Project) -> Result<Vec<Finding>, String> {
    match rule.check {
        Check::Pattern => pattern(rule, project),
        Check::Judgment => Ok(Vec::new()),
        _ if project.map.features.is_empty() => {
            Err("folder rules need a bakery.toml that lists the features".to_string())
        }
        Check::MapIsTrue => Ok(map_is_true(project)),
        Check::OnlyAllowedUses => Ok(only_allowed_uses(project)),
        Check::NoCircles => Ok(no_circles(project)),
        Check::FrontDoors => Ok(front_doors(project)),
    }
}

fn pattern(rule: &Rule, project: &Project) -> Result<Vec<Finding>, String> {
    let find = rule.find.as_ref().ok_or("a pattern rule needs `find`")?;
    let files = rule.files.as_ref().ok_or("a pattern rule needs `files`")?;
    let find = Regex::new(find).map_err(|e| e.to_string())?;
    let files = Regex::new(&glob(files)).map_err(|e| e.to_string())?;
    let mut found = Vec::new();
    for (file, text) in project
        .files
        .iter()
        .filter(|(file, _)| files.is_match(file))
    {
        for hit in find.find_iter(text) {
            let line = text[..hit.start()].matches('\n').count() + 1;
            let message = hit
                .as_str()
                .trim()
                .lines()
                .next()
                .unwrap_or_default()
                .to_string();
            found.push(Finding {
                file: file.clone(),
                line,
                message,
            });
        }
    }
    Ok(found)
}

/// Turns **/test*.py into a regular expression.
fn glob(pattern: &str) -> String {
    let escaped = regex::escape(pattern);
    let body = escaped.replace(r"\*\*/", "(.*/)?").replace(r"\*", "[^/]*");
    format!("^{body}$")
}

/// An import that goes from one feature to another.
struct Link<'a> {
    import: Import,
    to: String,
    user: &'a str,
    used: &'a str,
}

fn links(project: &Project) -> Vec<Link<'_>> {
    let mut links = Vec::new();
    for import in imports(project) {
        let Some(to) = import.to.clone() else {
            continue;
        };
        if let (Some(user), Some(used)) = (project.owner(&import.from), project.owner(&to))
            && user.name != used.name
        {
            links.push(Link {
                to,
                user: &user.name,
                used: &used.name,
                import,
            });
        }
    }
    links
}

fn map_is_true(project: &Project) -> Vec<Finding> {
    let mut found = Vec::new();
    for file in project.files.keys().filter(|file| project.covered(file)) {
        if project.owner(file).is_none() {
            found.push(Finding {
                file: file.clone(),
                line: 1,
                message: "no feature owns this file".into(),
            });
        }
    }
    for import in imports(project).into_iter().filter(|i| i.to.is_none()) {
        let message = format!("cannot find {} in this project", import.name);
        found.push(Finding {
            file: import.from,
            line: import.line,
            message,
        });
    }
    let used: BTreeSet<(&str, &str)> = links(project).iter().map(|l| (l.user, l.used)).collect();
    for feature in &project.map.features {
        for name in &feature.uses {
            if !used.contains(&(feature.name.as_str(), name.as_str())) {
                let message = format!("{} may use {name} but never does", feature.name);
                found.push(Finding {
                    file: "bakery.toml".into(),
                    line: 1,
                    message,
                });
            }
        }
    }
    found
}

fn only_allowed_uses(project: &Project) -> Vec<Finding> {
    links(project)
        .into_iter()
        .filter(|link| {
            let feature = project.map.features.iter().find(|f| f.name == link.user);
            feature.is_some_and(|f| !f.uses.iter().any(|name| name == link.used))
        })
        .map(|link| Finding {
            message: format!(
                "{} may not use {} ({})",
                link.user, link.used, link.import.name
            ),
            file: link.import.from,
            line: link.import.line,
        })
        .collect()
}

fn front_doors(project: &Project) -> Vec<Finding> {
    links(project)
        .into_iter()
        .filter(|link| {
            let feature = project.map.features.iter().find(|f| f.name == link.used);
            feature.is_some_and(|f| !f.front_door.is_empty() && !f.front_door.contains(&link.to))
        })
        .map(|link| Finding {
            message: format!("{} reaches inside {} ({})", link.user, link.used, link.to),
            file: link.import.from,
            line: link.import.line,
        })
        .collect()
}

/// Looks for circles in the map, not the code. `only-allowed-uses` already holds
/// the code to the map, so a map without circles keeps them out of the code too.
fn no_circles(project: &Project) -> Vec<Finding> {
    let mut uses: BTreeMap<&str, BTreeSet<&str>> = BTreeMap::new();
    for feature in &project.map.features {
        uses.insert(
            &feature.name,
            feature.uses.iter().map(String::as_str).collect(),
        );
    }
    let mut circles = BTreeSet::new();
    for feature in &project.map.features {
        for used in &feature.uses {
            let Some(mut circle) = shortest_path(&uses, used, &feature.name) else {
                continue;
            };
            // Start every circle at its first name, so one circle is reported once.
            let first = (0..circle.len()).min_by_key(|i| circle[*i]).unwrap_or(0);
            circle.rotate_left(first);
            circle.push(circle[0]);
            circles.insert(circle.join(" > "));
        }
    }
    let finding = |message| Finding {
        file: "bakery.toml".into(),
        line: 1,
        message,
    };
    circles.into_iter().map(finding).collect()
}

fn shortest_path<'a>(
    uses: &BTreeMap<&'a str, BTreeSet<&'a str>>,
    start: &'a str,
    end: &str,
) -> Option<Vec<&'a str>> {
    let mut queue = VecDeque::from([vec![start]]);
    let mut visited = BTreeSet::from([start]);
    while let Some(path) = queue.pop_front() {
        let last = path[path.len() - 1];
        if last == end {
            return Some(path);
        }
        for next in uses.get(last).into_iter().flatten() {
            if visited.insert(next) {
                let mut longer = path.clone();
                longer.push(next);
                queue.push_back(longer);
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::recipe;

    #[test]
    fn an_exception_covers_its_own_path_only() {
        let recipes = recipe::read(include_str!("../../recipes/no-shortcuts.toml")).unwrap();
        let rule = recipes
            .rules
            .iter()
            .find(|r| r.name == "no-silenced-warnings")
            .unwrap();
        let example = "# file: bakery.toml\n[[allow]]\nrule = \"no-silenced-warnings\"\npath = \"old/\"\n\
            because = \"Being deleted.\"\n# file: old/a.py\nimport os  # noqa\n# file: new/a.py\nimport os  # noqa\n";
        let found = run(rule, &Project::from_example(example).unwrap()).unwrap();
        assert_eq!(
            found.iter().map(|f| f.file.as_str()).collect::<Vec<_>>(),
            ["new/a.py"]
        );
    }
}
