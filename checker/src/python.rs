//! Finds which project files each Python file imports.

use crate::project::Project;
use std::collections::BTreeMap;
use tree_sitter::{Node, Parser};

pub struct Import {
    pub from: String,
    pub line: usize,
    /// None when the name belongs to this project but no such file exists.
    pub to: Option<String>,
    pub name: String,
}

pub fn imports(project: &Project) -> Vec<Import> {
    let modules: BTreeMap<String, &String> = project
        .files
        .keys()
        .filter(|file| file.ends_with(".py"))
        .map(|file| (module_name(file), file))
        .collect();

    let mut parser = Parser::new();
    parser
        .set_language(&tree_sitter_python::LANGUAGE.into())
        .expect("the Python grammar matches this parser");

    let mut found = Vec::new();
    for (file, text) in project
        .files
        .iter()
        .filter(|(file, _)| project.covered(file))
    {
        let Some(tree) = parser.parse(text, None) else {
            continue;
        };
        let mut names = Vec::new();
        walk(tree.root_node(), text, file, &mut names);
        for (line, base, name) in names {
            let full = if name.is_empty() {
                base.clone()
            } else {
                format!("{base}.{name}")
            };
            // `from shop import cart` can name a file or something inside shop.
            let to = modules.get(&full).or_else(|| modules.get(&base));
            let top = base.split('.').next().unwrap_or_default();
            let ours = modules
                .keys()
                .any(|m| m == top || m.starts_with(&format!("{top}.")));
            if ours && to.is_none_or(|to| *to != file) {
                found.push(Import {
                    from: file.clone(),
                    line,
                    to: to.map(|t| t.to_string()),
                    name: full,
                });
            }
        }
    }
    found
}

/// Collects (line, module, name) for every import, at any depth in the file.
fn walk(node: Node, text: &str, file: &str, out: &mut Vec<(usize, String, String)>) {
    let words = |n: Node| text[n.byte_range()].to_string();
    let plain = |n: Node| match n.child_by_field_name("name") {
        Some(name) if n.kind() == "aliased_import" => words(name),
        _ => words(n),
    };
    let line = node.start_position().row + 1;
    let mut cursor = node.walk();
    match node.kind() {
        "import_statement" => {
            for name in node.children_by_field_name("name", &mut cursor) {
                out.push((line, plain(name), String::new()));
            }
        }
        "import_from_statement" => {
            let Some(module) = node.child_by_field_name("module_name") else {
                return;
            };
            let base = absolute(&words(module), file);
            let names: Vec<Node> = node.children_by_field_name("name", &mut cursor).collect();
            if names.is_empty() {
                out.push((line, base, String::new())); // from x import *
            } else {
                out.extend(names.into_iter().map(|n| (line, base.clone(), plain(n))));
            }
        }
        _ => {
            for child in node.children(&mut cursor) {
                walk(child, text, file, out);
            }
        }
    }
}

/// shop/cart/items.py is shop.cart.items. shop/cart/__init__.py is shop.cart.
fn module_name(file: &str) -> String {
    let name = file.trim_end_matches(".py").replace('/', ".");
    name.strip_suffix(".__init__").unwrap_or(&name).to_string()
}

/// Turns `..payments`, written in shop/cart/items.py, into shop.payments.
fn absolute(module: &str, file: &str) -> String {
    let dots = module.chars().take_while(|c| *c == '.').count();
    if dots == 0 {
        return module.to_string();
    }
    let folders: Vec<&str> = file.split('/').collect();
    let keep = folders.len().saturating_sub(dots);
    let mut parts = folders[..keep].to_vec();
    if module.len() > dots {
        parts.push(&module[dots..]);
    }
    parts.join(".")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn found(example: &str) -> Vec<(usize, Option<String>)> {
        let project = Project::from_example(example).unwrap();
        imports(&project)
            .into_iter()
            .map(|i| (i.line, i.to))
            .collect()
    }

    #[test]
    fn follows_relative_aliased_and_nested_imports() {
        let example = "# file: shop/__init__.py\n# file: shop/pay/__init__.py\n# file: shop/pay/ledger.py\n\
            # file: shop/cart/items.py\nfrom ..pay import ledger as book\nimport os, shop.pay.ledger\n\
            def f():\n    from shop.pay import (\n        charge,\n    )\n";
        assert_eq!(
            found(example),
            vec![
                (1, Some("shop/pay/ledger.py".into())),
                (2, Some("shop/pay/ledger.py".into())),
                (4, Some("shop/pay/__init__.py".into())),
            ]
        );
    }

    #[test]
    fn ignores_the_word_import_in_text_and_reports_missing_files() {
        let example = "# file: shop/__init__.py\n# file: shop/a.py\nX = 'from shop.b import c'\n\
            # from shop.b import c\nfrom shop.gone import c\n";
        assert_eq!(found(example), vec![(3, None)]);
    }
}
