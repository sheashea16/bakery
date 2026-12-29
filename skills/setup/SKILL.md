---
name: setup
description: Look through a project and recommend which tests it needs. Use when the person starts using the bakery in a project, or says "setup".
---

# setup

Start by showing this title in a code block:

```
██████╗  █████╗ ██╗  ██╗███████╗██████╗ ██╗   ██╗
██╔══██╗██╔══██╗██║ ██╔╝██╔════╝██╔══██╗╚██╗ ██╔╝
██████╔╝███████║█████╔╝ █████╗  ██████╔╝ ╚████╔╝
██╔══██╗██╔══██║██╔═██╗ ██╔══╝  ██╔══██╗  ╚██╔╝
██████╔╝██║  ██║██║  ██╗███████╗██║  ██║   ██║
╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝   ╚═╝
```

Then look through the project: what it does, how complex it is, what would hurt most if it broke, and which tests it already has.

Ask one question at a time, each as its own slide. Use the question picker if there is one, or ask in the chat if not. Keep the words on a slide few.

1. **"Which tests should run?"** Tick boxes with the tests from [this list](../bake/testing.md) that are worth it here. A simple project needs only a few. Four fit on a slide, so use a second one if you need it. Name the rest of the list in the question, so the person can add one by typing it. Leave out the reasons unless they ask. If `taste/testing.md` is already there, only suggest what should change.
2. **How should your pull requests look?** Use `pr-style` for this one.
3. **"Who should review your pull requests?"** Claude, Codex or Skip. [This page](reviewers.md) says what each one needs.

End with a "You're set up." slide: what is on, the links for the parts only they can do, and that `/bake` comes next.

One small pull request holds their picks, with the list of tests saved as `taste/testing.md`, and every ticked GitHub test runs on every pull request from then on. If the project already fails one, say so instead of hiding it. The reviewer gets its own small pull request. The links include the GitHub setting that blocks merging when tests fail.
