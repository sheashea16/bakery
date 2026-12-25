//! bakery check <project> --recipes <folder>
//!
//! Exit code 0: nothing blocks. 1: a block rule found something new. 2: could not run.

mod checks;
mod project;
mod python;
mod recipe;

use project::Project;
use recipe::{Check, Mode, Recipe, Rule};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::{env, fs};

const HELP: &str = "bakery taste --recipes FOLDER            run every rule on its own examples
bakery check PROJECT --recipes FOLDER    run every rule on a project
  --known FILE    skip the findings listed in FILE, so only new ones count
  --learn FILE    write today's findings to FILE and stop";

fn main() -> ExitCode {
    match start(env::args().skip(1).collect()) {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => ExitCode::from(1),
        Err(problem) => {
            eprintln!("bakery could not run: {problem}");
            ExitCode::from(2)
        }
    }
}

fn start(args: Vec<String>) -> Result<bool, String> {
    let option = |name: &str| {
        let at = args.iter().position(|a| a == name)?;
        args.get(at + 1).map(PathBuf::from)
    };
    let recipes = || read_recipes(&option("--recipes").ok_or(HELP)?);
    match args.first().map(String::as_str) {
        Some("taste") => taste(&recipes()?),
        Some("check") => {
            let root = args.get(1).filter(|a| !a.starts_with("--")).ok_or(HELP)?;
            let project = Project::from_folder(Path::new(root))?;
            check(&project, &recipes()?, option("--known"), option("--learn"))
        }
        _ => Err(HELP.to_string()),
    }
}

fn read_recipes(folder: &Path) -> Result<Vec<Recipe>, String> {
    let entries = fs::read_dir(folder).map_err(|e| format!("{}: {e}", folder.display()))?;
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.retain(|p| p.extension().is_some_and(|e| e == "toml") && !p.ends_with("TEMPLATE.toml"));
    paths.sort();
    if paths.is_empty() {
        return Err(format!("no recipes in {}", folder.display()));
    }
    let read = |path: &PathBuf| {
        let text = fs::read_to_string(path).map_err(|e| e.to_string())?;
        recipe::read(&text).map_err(|e| format!("{}: {e}", path.display()))
    };
    paths.iter().map(read).collect()
}

/// Checks the recipes themselves: each rule must flag its bad example and pass its good one.
fn taste(recipes: &[Recipe]) -> Result<bool, String> {
    let mut all_good = true;
    for recipe in recipes {
        println!("\n{}: {}", recipe.name, recipe.about);
        for rule in &recipe.rules {
            let verdict = if rule.check == Check::Judgment {
                "by hand   no tool can check this"
            } else if hits(rule, &rule.bad)? == 0 {
                all_good = false;
                "BROKEN    misses its bad example"
            } else if hits(rule, &rule.good)? > 0 {
                all_good = false;
                "BROKEN    flags its good example"
            } else {
                "works"
            };
            println!("  {:<22}{verdict}", rule.name);
        }
    }
    Ok(all_good)
}

fn hits(rule: &Rule, example: &str) -> Result<usize, String> {
    let project = Project::from_example(example)?;
    let found = checks::run(rule, &project).map_err(|e| format!("{}: {e}", rule.name))?;
    Ok(found.len())
}

fn check(
    project: &Project,
    recipes: &[Recipe],
    known: Option<PathBuf>,
    learn: Option<PathBuf>,
) -> Result<bool, String> {
    // How many times each known finding is allowed to appear.
    let mut allowed: BTreeMap<String, usize> = BTreeMap::new();
    if let Some(path) = known {
        let text = fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))?;
        for line in text.lines() {
            *allowed.entry(line.to_string()).or_default() += 1;
        }
    }
    let mut keys = Vec::new();
    let (mut blocking, mut trial) = (0, 0);
    for rule in recipes.iter().flat_map(|r| &r.rules) {
        let mut found = checks::run(rule, project).map_err(|e| format!("{}: {e}", rule.name))?;
        // No line number in the key: moving old code must not make it new.
        found.retain(|f| {
            let key = format!("{} | {} | {}", rule.name, f.file, f.message);
            let new = match allowed.get_mut(&key) {
                Some(left) if *left > 0 => {
                    *left -= 1;
                    false
                }
                _ => true,
            };
            keys.push(key);
            new
        });
        if found.is_empty() || learn.is_some() {
            continue;
        }
        let label = if rule.mode == Mode::Block {
            "BLOCK"
        } else {
            "trial"
        };
        println!("\n{label}  {} ({})", rule.name, found.len());
        println!("  why  {}\n  fix  {}", rule.why, rule.fix);
        for f in &found {
            println!("    {}:{}  {}", f.file, f.line, f.message);
        }
        match rule.mode {
            Mode::Block => blocking += found.len(),
            Mode::Trial => trial += found.len(),
        }
    }
    if let Some(path) = learn {
        fs::write(&path, keys.join("\n") + "\n").map_err(|e| format!("{}: {e}", path.display()))?;
        println!("Wrote {} known findings to {}", keys.len(), path.display());
        return Ok(true);
    }
    println!(
        "\n{}, {}",
        plural(blocking, "blocking finding"),
        plural(trial, "trial finding")
    );
    Ok(blocking == 0)
}

/// plural(3, "finding") is "3 findings".
fn plural(count: usize, word: &str) -> String {
    format!("{count} {word}s")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_recipe_proves_itself() {
        let recipes = read_recipes(Path::new("../recipes")).unwrap();
        assert_eq!(taste(&recipes), Ok(true));
    }

    // Shea's first Rust task. See YOUR-TURN.md.
    #[test]
    #[ignore = "waiting for shea"]
    fn one_finding_has_no_s() {
        assert_eq!(plural(1, "finding"), "1 finding");
        assert_eq!(plural(2, "finding"), "2 findings");
    }
}
