# Bakery

A compiler for your taste.

A compiler refuses code that breaks the rules of a language. Bakery is a Claude Code plugin meant to do the same for the way you like software built: if a change breaks one of your practices, it does not go in.

**Status: a first draft, to learn from.** The recipes and the checker work from the command line. Nothing runs by itself, and the plugin does not use them yet.

## Ideas behind it

- **Make the right thing the default.** Types, lint rules and tests hold the line, not reminders.
- **The codebase is the prompt.** Agents copy what is already there, so keep it worth copying.
- **Structure is context.** Clear folders and dependencies that flow one way help people and agents.
- **Repeated problems become checks.** An error message that says how to fix the cause beats advice in a document.
- **Show that it works.** Run the code, use the app, keep the proof.
- **Do the simple thing that works.**

## Install

In Claude Code:

```
/plugin marketplace add sheashea16/bakery
/plugin install bakery@bakery
```

## How it fits together

```mermaid
flowchart LR
    R["recipes/<br/>your taste, as data"] --> C{{"checker"}}
    M["bakery.toml<br/>the project's feature map"] --> C
    P["the code"] --> C
    C -->|nothing new| G["goes in"]
    C -->|breaks a rule| S["stops, says why<br/>and how to fix it"]
```

| Folder | What it is for |
| --- | --- |
| `.claude-plugin/` | What Claude Code needs to install this |
| `recipes/` | Lists of rules. All follow `TEMPLATE.toml` |
| `checker/` | The Rust program that reads recipes and refuses changes |

## A rule

| Field | What it says |
| --- | --- |
| `name`, `why`, `fix` | What it is, why it matters, what to do instead |
| `mode` | `trial` only reports. `block` refuses the change |
| `check` | How it is checked: see below |
| `bad`, `good` | Examples. The checker must flag one and pass the other |

| `check` | Looks at |
| --- | --- |
| `pattern` | Text in files, with `files` and `find` |
| `map-is-true` | Files no feature owns, imports that lead nowhere, permissions nobody uses |
| `only-allowed-uses` | Imports the map does not allow |
| `no-circles` | Features in the map that need each other |
| `front-doors` | Imports that reach inside a feature |
| `judgment` | Nothing. A person or a reviewer decides |

## The feature map

One `bakery.toml` in the project, not here:

```toml
[[feature]]
name = "cart"
does = "Holds what a shopper picked."
owns = ["shop/cart/"]
uses = ["payments"]
front_door = ["shop/cart/__init__.py"]

[[allow]]
rule = "front-doors"
path = "shop/old_names/"
because = "These files exist to point old names at the insides."
```

## Try it

```
cd checker
cargo run -- taste --recipes ../recipes
cargo run -- check PATH_TO_PROJECT --recipes ../recipes
```

On a project with old problems, save them once with `--learn known.txt`. After that, `--known known.txt` reports only new ones.

## What it cannot see

- An agent that edits `bakery.toml` to give itself permission. A person has to review that file.
- Deleted or hollow tests, and code copied instead of imported.
- Imports built from text while the program runs.
- Languages other than Python, for the folder rules.
