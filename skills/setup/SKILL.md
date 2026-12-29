---
name: setup
description: Look through a project and recommend which tests it needs. Use when the person starts using the bakery in a project, or says "setup".
---

# setup

Ask with the slides, which open in their own Terminal window. `slides.mjs` is next to this file:

```
node slides.mjs open                       opens the window and prints a FOLDER
node slides.mjs ask FOLDER "Linting, Unit" ticks what you recommend, then waits and prints what they picked
node slides.mjs did FOLDER "Linting"       checks one off while you set things up
node slides.mjs end FOLDER "..."           the last slide
```

If the slides can't open, like on Windows or in the cloud, ask the same questions in the chat, one at a time.

1. Open the slides first, so the person has something to look at.
2. Look through the project: what it does, how complex it is, what would hurt most if it broke, and which tests it already has.
3. Recommend the tests from [this list](../bake/testing.md) that are worth it here. A simple project needs only a few. If `taste/testing.md` is already there, recommend its ticked tests and what should change. The slides also ask how their pull requests should look, who should review them (Claude, Codex or Skip), and if you should clean up the project (Organize + glaze, Organize or Skip). Give `ask` the longest time limit you can, and run it again if it runs out.
4. Set up what they picked. Check off each test, "Pull request style", and "Claude reviews" or "Codex reviews" when it's done.
5. End with what is on, the links for the parts only they can do, and that `/bake` comes next. Put the links in the chat too.
6. If they picked it, use `organize` last. For Organize + glaze, wait until the organizing is merged, then `glaze` only the part that needs it most. Name the other messy parts, so they can say `/glaze` when they want more.

One small pull request holds the list of tests as `taste/testing.md` and their pull request style, saved the way `pr-style` says. Every ticked GitHub test runs on every pull request from then on, and again on `main` after every merge, since two pull requests can each pass alone and break together. They run side by side, with packages saved between runs, and finish in under 5 minutes. If they can't, say which one is slow. If the project already fails one, say so instead of hiding it. The reviewer gets its own small pull request, and [this page](reviewers.md) says what each one needs. The links include the GitHub setting that blocks merging when tests fail. Its option to keep branches up to date catches two pull requests that break together before they merge, but each merge means the other open ones get updated and tested again. Let the person decide.
