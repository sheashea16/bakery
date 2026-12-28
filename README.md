<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="Bakery" width="592">
  </picture>
</h1>

A compiler for your taste.

Trust your agents to write code the way you like it. Bakery is a Claude Code plugin that checks every change against your rules, and Claude keeps fixing it until it passes. Then you just review the pull request.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/loop-dark.svg">
  <img src="docs/loop-light.svg" alt="Prompt, tests, write, check, pull request. If anything fails, Claude goes back to write." width="760">
</picture>

## Install

You need [Claude Code](https://claude.com/claude-code) and Node 20 or newer.

```
npm install -g git+https://github.com/sheashea16/bakery.git
```

Then, in your project:

```
bakery setup
```

![The setup, one slide at a time](docs/setup.png)

It asks what has to pass before a pull request, writes the map and the checks, and adds `/bake` to Claude Code. You can load a recipe at the end. Problems that were already in your code are left alone: only new or changed lines have to pass. It does not commit anything.

You say yes by typing `approve rules`, `approve tests` or `approve plan`. Claude is not allowed to do that for you.

**To have ChatGPT check Claude's work**, install [Codex](https://developers.openai.com/codex/cli), run `codex login`, and tick "ChatGPT audit" in the setup.

## What stops a change

These pass or fail, and no AI decides. They run while Claude works, and all but the last one run again on GitHub.

| Check | What it refuses |
| --- | --- |
| The map matches the project | A file nobody has a place for, or a part using one it should not |
| Your checks | Anything your project already runs, plus the rules Claude wrote with you |
| Tests and rules are the approved ones | A test or rule that changed without your yes |
| Held-back tests | Code that only works for the tests Claude can see |
| Claude says it used the app | A pull request before Claude wrote down what it tried in this version |

The one who writes the code does not write the tests. A separate helper writes them from what you typed, word for word, and never sees the code.

Every bug gets a test before it gets fixed. `bakery bug` runs that test while the bug is still there, and refuses it if it passes. The test stays, so the bug cannot come back.

## The project map

`.bakery/map.md` is a tree of what your project does and where each part lives. Claude reads it first. The checks compare it with the real code, and refuse a file without a place, a place without files, or a use the map does not allow. They cannot tell whether a description is still true.

```
- booking: books a visit
    in: src/booking
    uses: calendar
    - reminders: texts people the day before
        in: src/booking/reminders
- calendar: knows which times are free
    in: src/calendar
```

## Skills

All of these are plain text. Change them to fit you, or tell Claude what you want different.

| Skill | What it does |
| --- | --- |
| `set-up` | Learns your project, draws the map and writes the checks in your language |
| `bake` | The loop above |
| `verify` | Uses the app, then proves the change with random inputs, broken code, TLA+ or Lean |
| `pull-request` | What a pull request looks like |
| `trigger` | Starts work by itself: at a time, or when something happens |
| `recipe` | Uses a [recipe](recipes/), or saves one |
| `learn` | Turns something you did not like into a check |

## What it cannot do

- It stops shortcuts, not someone determined to get around it. A shell command written to dodge the checks could.
- On GitHub, approvals are a file in the change. Always look when a pull request says a rule or test changed.
- The ChatGPT audit has only been tried on one tiny project. It caught both planted bugs. Codex can only write in a copy of your project, but it may be able to read other files on your computer.

## License

[MIT](LICENSE)
