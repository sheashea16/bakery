<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="Bakery" width="592">
  </picture>
</h1>

A compiler for your taste.

A Claude Code plugin that is being rebuilt smaller, one piece at a time. So far it has two skills:

- [`bake`](skills/bake/SKILL.md) turns a request into pull requests that are ready to review.
- [`fix`](skills/fix/SKILL.md) fixes a mistake, and makes it hard to repeat if it keeps happening. It is based on [`correct`](https://github.com/cursor/plugins/tree/main/pstack/skills/correct) by Lauren Tan.

The larger version it replaces is on the [`full-version`](https://github.com/sheashea16/bakery/tree/full-version) branch.

## Your taste

Put your own rules in a `taste/` folder in your project, one short file per rule, and `bake` follows them. The bakery comes with no rules, so the only ones are yours.

## License

[MIT](LICENSE)
