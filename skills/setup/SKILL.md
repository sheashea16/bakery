---
name: setup
description: Look through a project and recommend which tests it needs. Use when the person starts using the bakery in a project, or says "setup".
---

# setup

Look through the project: what it does, how complex it is, what would hurt most if it broke, and which tests it already has.

Show [this list](../bake/testing.md) by test name, with "(recommended)" next to the ones worth it here. A simple project needs only a few. Leave out the reasons unless the person asks.

Let the person choose, and save the list as `taste/testing.md` with their picks ticked. If that file is already there, only suggest what should change.

Then ask "How should your pull requests look?", with the styles on [this page](pr-styles.md) and Skip. Show the example for each. Save their pick and its example as `taste/pr-style.md`.

One small pull request holds what they picked, and every ticked GitHub test runs on every pull request from then on. If the project already fails one, say so instead of hiding it. Then give the person the link to the GitHub setting that blocks merging when tests fail, since only they can turn it on.

Also ask "Who should review your pull requests?", with the choices Claude, Codex and Skip. [This page](reviewers.md) says what each one needs. Set up their pick in its own small pull request, and give them links for the parts only they can do.
