# Bakery

A compiler for your taste.

A compiler refuses code that breaks the rules of a language. Bakery is a Claude Code plugin that does the same for the way you like software built: if a change breaks one of your practices, it does not go in.

```mermaid
graph LR
  Ask[You ask] --> Tests --> Write --> Check --> Use[Use it] --> Audit --> PR[Pull request]
  Check -- fails --> Write
  Audit -- shows a bug --> Write
  PR -. something you did not like becomes a rule .-> Check
```

**Status: first version.** It has built one small app. JavaScript and TypeScript get every check. Python gets all but the import check.

## What stops a change

Claude cannot finish while one of these fails. They are pass or fail, and no AI decides.

| Check | What it refuses |
| --- | --- |
| Files are where they belong | A file in the main folder, or in a folder you did not list |
| Folders only use what they may | An import your folder list does not allow, or two files that need each other |
| No shortcuts | Tests that are switched off or can never fail, silenced checkers, swallowed errors, code that acts differently under test |
| Plan, tests and rules are the approved ones | A test or rule (or a plan, if you made one) that changed without a yes from you |
| Your project's own checks | Whatever your project already runs: types, lint, tests |
| Held-back tests | Code that only works for the tests Claude can see |

The code writer does not write the tests. A separate helper, or another company's model, writes them from what you typed, word for word, and never sees the code.

## Install

In Claude Code:

```
/plugin marketplace add sheashea16/bakery
/plugin install bakery@bakery
```

Then, in any project, ask Claude to "bake" something. It starts right away. If you want to agree on a plan first, say so. The first time, it looks at your project and suggests settings.

You say yes by typing `approve plan`, `approve tests` or `approve rules`. Claude cannot do that for you.

## Settings

One file per project, `.bakery/bakery.json`:

| Setting | What it is |
| --- | --- |
| `folders` | Every folder, what it is for, and which others it `mayUse` |
| `mainFolderFiles` | The only files allowed in the main folder |
| `commands` | Your project's own checks |
| `tests`, `heldBack` | Where the tests are, and the ones Claude cannot read |
| `outside` | Commands that run another company's model for `tests` and `audit` |
| `pictures`, `pr` | Where screenshots go, and what a pull request shows, in order |

To use Codex for the other side:

```json
"outside": {
  "tests": "codex exec - --sandbox workspace-write --skip-git-repo-check",
  "audit": "codex exec - --sandbox workspace-write --skip-git-repo-check"
}
```

## Teaching it

Say what you did not like. Claude writes a rule with one bad and one good example, and you approve it. New rules warn before they block. Skipping a rule is allowed (`// ast-grep-ignore`), and every skip shows up in the pull request.

## What it cannot do yet

- It stops shortcuts, not someone determined to get around it. A shell command written to dodge the checks could.
- Codex and other outside models have only been tried with a stand-in.
- It does not run on GitHub, put anything live, or start work by itself.

## Folders

| Folder | What it is for |
| --- | --- |
| `bin/` | The `bakery` command |
| `checks/` | What can refuse a change |
| `rules/`, `rule-examples/` | The shortcut rules, each with good and bad examples |
| `hooks/` | When the checks run |
| `skills/`, `agents/` | The steps, and the two helpers |

It leans on [ast-grep](https://ast-grep.github.io) for the rules and [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) for the imports.
