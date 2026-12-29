<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="Bakery" width="592">
  </picture>
</h1>

A compiler for your taste.

A Claude Code plugin that is being rebuilt smaller, one piece at a time. So far it has three skills:

- [`bake`](skills/bake/SKILL.md) turns a request into pull requests that are ready to review.
- [`fix`](skills/fix/SKILL.md) fixes a mistake, and makes it hard to repeat if it keeps happening. It is based on [`correct`](https://github.com/cursor/plugins/tree/main/pstack/skills/correct) by Lauren Tan.
- [`taste`](skills/taste/SKILL.md) saves how you like things as a rule.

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

## Your tests

The first time you use `bake` in a project, it asks which tests you want from [this list](skills/bake/testing.md). The list says what each test does and where it runs.

Your picks are saved in `taste/testing.md`. To change them, edit that file or tell `/taste`.

## A second opinion

You can have another model review Claude's pull requests. With Codex, follow [OpenAI's guide](https://learn.chatgpt.com/docs/third-party/github) and turn on "Automatic review" for your project. Claude fixes the real problems it finds.

## License

[MIT](LICENSE)
