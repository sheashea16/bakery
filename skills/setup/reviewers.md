# Reviewers

The reviewer looks for bugs and comments on the pull request. It never changes the code.

## Claude

Uses the person's Claude plan.

- Claude adds a workflow like [the bakery's own](../../.github/workflows/review.yml).
- The person installs the [Claude GitHub app](https://github.com/apps/claude), runs `claude setup-token`, and saves the token as the secret `CLAUDE_CODE_OAUTH_TOKEN`.

The first review comes after the workflow is merged.

## Codex

Uses the person's ChatGPT plan. No file needed.

- The person links GitHub to ChatGPT, which needs 2FA, then turns on Automatic review for the project in [Codex's settings](https://chatgpt.com/settings/code-review).

## Open source model

Runs [PR-Agent](https://github.com/The-PR-Agent/pr-agent) with a model from [OpenRouter](https://openrouter.ai/models), paid per use. Ask which model.

- Claude adds the workflow below with their model.
- The person makes an [OpenRouter key](https://openrouter.ai/settings/keys) and saves it as the secret `OPENROUTER_KEY`.

```yaml
name: Review
on:
  pull_request:
    types: [opened, reopened, ready_for_review]

permissions:
  contents: read
  issues: write
  pull-requests: write

jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: docker://pragent/pr-agent:0.51.0-github_action
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          OPENROUTER__KEY: ${{ secrets.OPENROUTER_KEY }}
          CONFIG__MODEL: openrouter/THE-MODEL
          CONFIG__FALLBACK_MODELS: "[]"
          # Only review. Don't rewrite the description or suggest extra changes.
          GITHUB_ACTION_CONFIG__AUTO_REVIEW: "true"
          GITHUB_ACTION_CONFIG__AUTO_DESCRIBE: "false"
          GITHUB_ACTION_CONFIG__AUTO_IMPROVE: "false"
```
