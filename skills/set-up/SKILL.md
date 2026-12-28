---
name: set-up
description: Set up the bakery in a project, in any language. Use the first time the bakery is used in a repository, or when its checks no longer fit the project.
---
The person can also do this themselves with `bakery setup` in their terminal. It asks what has to pass, and has Claude follow this same guide.

If the shell cannot find `bakery`, run `"${CLAUDE_PLUGIN_ROOT}/oven/bakery"` instead.

Look at the project first: its language, its tools, how its tests run and what its folders are for. Use what it already has before adding anything. Then write these.

## 1. The map: `.bakery/map.md`

A tree of the parts of the project. Claude reads it before anything else, so keep each line short.

```
# Map

- booking: books a visit
    in: src/booking
    uses: calendar
    try: open the site and press "Book"
    - reminders: texts people the day before
        in: src/booking/reminders
- calendar: knows which times are free
    in: src/calendar
- settings: project files
    in: package.json, tests/**
```

- `in` is a file, a folder, or a folder and everything below it (`/**`). Every file needs a place.
- `uses` lists the other parts it may use. A part may always use its own branches. Nothing may go in a circle.
- `try` says how a person reaches it.

## 2. The settings: `.bakery/bakery.json`

```json
{
  "base": "main",
  "steps": ["lint", "tests", "app"],
  "app": "<how to start it, and where to look>",
  "checks": {
    "types": "<command>",
    "no hidden errors": { "run": "<command>", "one": "<command> {}", "kinds": [".xyz"] },
    "tests notice broken code": { "run": "<command>", "when": "pr" },
    "nobody can double book": { "run": "<command>", "touching": ["booking"] }
  },
  "imports": "<command>",
  "tests": ["tests"],
  "heldBack": { "folder": "tests/held-back", "run": "<command>", "show": "^FAIL" },
  "locked": ["<file>", "<file.json>#<key>"],
  "skipMarks": ["<text>"],
  "outside": { "audit": "codex exec - --ignore-user-config --sandbox workspace-write --skip-git-repo-check" }
}
```

- `steps`: what the person wants to pass before a pull request: `lint`, `tests`, `app` and `audit`. Ask them. With `app`, a pull request has to wait until Claude used the app.
- `checks`: a command passes when it exits with 0. `one` is the same check for a single file, and runs right after a file ending in one of `kinds` is edited. The quick ones run at the same time, so they should not write to the same files. `"when": "pr"` is for slow ones, which run after those, one by one. `touching` runs it only when those parts of the map changed.
- `imports`: prints one line for each import between the project's own files, as `from-file -> to-file`. The bakery compares them with `uses`.
- `heldBack`: tests the code writer cannot read. `show` picks the lines with the names of failed ones. The normal test command must leave this folder out.
- `locked`: files, folders or one part of a JSON file that could switch a check off, such as the linter's own settings.
- `skipMarks`: the comments that make this project's tools skip a rule. Each one is listed in the pull request.
- `outside.audit`: needs the Codex command line tool, signed in with a ChatGPT account (`codex login`). `--ignore-user-config` keeps the person's other Codex tools, like screen control, out of the audit. It also ignores the model they picked, so add `-m <model>` if they want a certain one. Leave `outside` out if they do not have it.

## 3. The checks

Start with what the project already runs: types, linter, tests, build. Then turn each idea below into an exact check for this project's language, unless a tool it already uses covers it. Prefer switching on an existing rule to writing one.

- **No hidden errors.** An error is caught and nothing happens.
- **No switched-off tests.** A test is skipped, or told to pass whatever happens.
- **No empty tests.** A test that can never fail.
- **No silenced checkers.** A comment tells a tool to look away.
- **No special treatment for tests.** The app acts differently when it is being tested.

The message a check prints should say what is wrong, why it matters and how to fix it. Give each problem its own line that starts with `file:line:`, so the bakery can tell old problems from new ones.

A check that has never caught anything proves nothing. For each one with `one`, put a `bad` and a `good` example in `.bakery/examples/<check name>/` and run `bakery try`.

If an idea cannot be checked exactly in this language, leave it out and say so. Do not fake it.

## 4. The same checks on GitHub

Copy [bakery-check.yml](bakery-check.yml) to `.github/workflows/`, and add the steps that install what this project needs.

## 5. Show it

Run `bakery check` and fix the settings until the project passes as it is today. If old code fails a new check, tell the person how much, and do not fix it unasked. `bakery setup` writes those old problems down in `.bakery/old-problems.json`, and then only new or changed lines have to pass. Then show them the map and the list of checks in plain words. They type "approve rules".
