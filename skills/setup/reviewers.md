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
