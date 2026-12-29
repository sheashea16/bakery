---
name: trigger
description: Set a project up so a label on a GitHub issue starts Claude, which opens a pull request. Use when the person wants issues to turn into pull requests, or says "trigger".
---

# trigger

Set the project up so that putting the `bake` label on a GitHub issue starts Claude on GitHub, and a pull request comes back. It's ready when:

- One small pull request adds a workflow like [the bakery's own](../../.github/workflows/bake.yml), plus steps that install what the project's tests need.
- The `bake` label exists.
- The project has a `taste/testing.md`. If not, use `setup` first, because nobody can answer its questions during a run.
- The person has the Claude app and the token from [this page](../setup/reviewers.md). If Claude also reviews their pull requests, this is already done, and the review workflow needs `allowed_bots: claude` to review the ones Claude opens.

Tell the person that it works once the workflow is merged. Only people who can change the project's code can start it, but Claude reads the whole issue and its comments, so they should read one from a stranger before adding the label.
