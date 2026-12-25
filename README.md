# Bakery

A compiler for your taste.

A compiler refuses code that breaks the rules of a language. Bakery is a Claude Code plugin meant to do the same for the way you like software built: if a change breaks one of your practices, it does not go in.

**Status: an empty shell.** It installs, and it does nothing yet. What the first version does is still being planned.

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

## Where things will go

| Folder | What it is for |
| --- | --- |
| `.claude-plugin/` | What Claude Code needs to install this |
| `skills/` | How to do something well, for the parts that take judgment |
| `checks/` | What can refuse a change |
| `hooks/` | When the checks run |

Only the first one exists today. Anything specific to a project lives in that project, not here.
