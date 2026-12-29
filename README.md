<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="Bakery" width="592">
  </picture>
</h1>

A compiler for your taste.

A Claude Code plugin that is being rebuilt smaller, one piece at a time. So far it has nine skills:

- [`setup`](skills/setup/SKILL.md) looks through your project and recommends which tests it needs.
- [`bake`](skills/bake/SKILL.md) turns a request into pull requests that are ready to review.
- [`fix`](skills/fix/SKILL.md) fixes a mistake, and makes it hard to repeat if it keeps happening.
- [`taste`](skills/taste/SKILL.md) saves how you like things as a rule.
- [`pr-style`](skills/pr-style/SKILL.md) lets you choose how your pull requests look.
- [`organize`](skills/organize/SKILL.md) sorts your folders by feature, so Claude can find things without searching everywhere.
- [`glaze`](skills/glaze/SKILL.md) cleans up messy code without changing what it does.
- [`recipe`](skills/recipe/SKILL.md) turns a feature into one file you can reuse in any project.
- [`trigger`](skills/trigger/SKILL.md) starts Claude by itself when something happens, and you get a pull request.

The larger version it replaces is on the [`full-version`](https://github.com/sheashea16/bakery/tree/full-version) branch.

## Your map

`bake` keeps a `MAP.md` in your project. It shows what the features are, which ones need each other, and where the code is, so Claude doesn't have to search the whole project. [See an example](skills/bake/map.md).

## Your taste

Tell Claude what you like:

```
/taste I like short commit messages
```

It becomes a rule in your project's `taste/` folder, one short file per rule, and `bake` follows it.

The first time, the folder is made for you with [one example](taste/example.md) that shows what a rule looks like. Claude skips the example, so the only rules are yours.

## Your mistakes

`fix` keeps a short list of past mistakes in your project's `MISTAKES.md`, so a new chat can tell when one is a repeat. The first time, it only gets fixed. The second time, it also gets a test, a lint rule or a taste rule.

## Your tests

Start with:

```
/setup
```

![The setup slides](docs/setup.png)

On a Mac, the slides open in their own Terminal window. Anywhere else, Claude asks in the chat. The last slide asks if Claude should also organize your folders, and `glaze` the messiest part of your code.

Claude looks through your project and recommends tests from [this list](skills/bake/testing.md). A simple project gets a few, and a complex one gets more. You pick which ones to use, and Claude makes a small pull request that runs them on GitHub.

If you skip this, `bake` does it the first time you use it.

Your picks are saved in `taste/testing.md`. To change them, edit that file or tell `/taste`.

## Your pull requests

`/setup` asks how you want your pull requests to look: mostly pictures, a mix, or mostly text. Claude then uses [the picture that fits the change](skills/pr-style/pictures.md).

Your pick is saved in `taste/pr-style.md`, and `bake` follows it. To change it later, use `/pr-style`.

## Your reviewer

`/setup` also asks who should review your pull requests: Claude or Codex. You can skip it. [See what each one needs](skills/setup/reviewers.md).

## Your recipes

Turn something you built into a recipe:

```
/recipe the undo button
```

Claude writes one file in your project's `recipes/` folder, always with the same four parts, and leaves out anything private. [See an example](skills/recipe/example.md).

To use it, drop the file in a chat in any project and say "bake this". To share it, send the file.

## Your triggers

Say when Claude should start, and what it should do:

```
/trigger when a customer complains, find a fix
/trigger when my tests fail on main, fix them
/trigger every Monday, look for bugs
```

Claude sets it up once. From then on it runs on GitHub, so your computer can be off, and you get a pull request to review. [See an example](skills/trigger/example.yml).

Anything that comes from your app, like a complaint, also needs a small change in the app to send it.

## License

[MIT](LICENSE)
