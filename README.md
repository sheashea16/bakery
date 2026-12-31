<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="Bakery" width="592">
  </picture>
</h1>

A compiler for your taste.

Trust your agents to write code the way you like it. Bakery is nine skills for Claude Code. You ask for something, and you get pull requests that are ready to review.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/skills-dark.svg">
  <img src="docs/skills-light.svg" alt="You, a trigger or a recipe start bake, which builds and tests it and opens a pull request for you to review. Prep helps you think an idea through first. If there is a mistake, fix corrects it and remembers it. Bake follows your tests from setup, your rules from taste and your pull request look from pr-style. Any time, organize cleans up your folders and code." width="760">
</picture>

## Install

In your terminal:

```
claude plugin marketplace add sheashea16/bakery
claude plugin install bakery@bakery
```

Then open your project in Claude Code and type `/setup`. You pick your tests, how your pull requests look, who reviews them and how changes go live.

<img src="docs/setup.png" alt="The setup slides" width="600">

On a Mac, these open in their own window. Anywhere else, Claude asks in the chat.

## Skills

Click one to read it.

| Type this | What you get |
| --- | --- |
| [`/setup`](skills/setup/SKILL.md) | The [tests](skills/bake/testing.md) your project needs, running on GitHub, [a reviewer](skills/setup/reviewers.md) if you want one, and [how changes go live](skills/setup/releases.md) |
| [`/prep a blog for my site`](skills/prep/SKILL.md) | Your idea talked through until you both mean the same thing, and a short plan for `bake` |
| [`/bake add dark mode`](skills/bake/SKILL.md) | Pull requests that are tested and ready to review |
| [`/fix the menu is cut off`](skills/fix/SKILL.md) | The mistake fixed, and a test or rule if it happens again |
| [`/taste I like short commit messages`](skills/taste/SKILL.md) | A lint rule or test if one can catch it, or a written rule that `bake` follows |
| [`/pr-style`](skills/pr-style/SKILL.md) | Pull requests with mostly pictures, a mix, or mostly text |
| [`/organize`](skills/organize/SKILL.md) | One folder for each feature and cleaner code, and your project does the same thing as before |
| [`/recipe the undo button`](skills/recipe/SKILL.md) | [One file](skills/recipe/example.md) you can reuse in any project, or send to a friend |
| [`/trigger when my tests fail on main, fix them`](skills/trigger/SKILL.md) | Claude [starts by itself](skills/trigger/example.yml) on GitHub, even when your computer is off |

## What it adds to your project

| File | What it's for |
| --- | --- |
| [`MAP.md`](skills/bake/map.md) | What your features are and where the code is, so Claude doesn't have to search |
| [`taste/`](taste/example.md) | Your rules that take judgment, one short file each |
| `MISTAKES.md` | Past mistakes, so Claude can tell when one is a repeat |
| [`recipes/`](skills/recipe/example.md) | The features you saved to reuse |

## License

[MIT](LICENSE)
