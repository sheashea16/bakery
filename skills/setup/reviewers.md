# Reviewers

The reviewer looks for bugs, and for old tests that were deleted, skipped or loosened. It comments on the pull request. It never changes the code.

## Claude

Uses the person's Claude plan.

- Claude adds a workflow like [the bakery's own](../../.github/workflows/review.yml).
- The person installs the [Claude GitHub app](https://github.com/apps/claude), runs `claude setup-token`, and saves the token as the secret `CLAUDE_CODE_OAUTH_TOKEN`.

The first review comes after the workflow is merged.

## Codex

Uses the person's ChatGPT plan.

- Claude adds this to the project's `AGENTS.md`, because Codex only comments on problems rated P0 or P1:

  ```
  ## Code Review Rules

  Deleting, skipping or loosening an old test, or loosening test or lint settings, is a P1 problem, even if the tests pass. Say what is no longer tested, and if the pull request gives a good reason.
  ```
- The person links GitHub to ChatGPT, which needs 2FA, then turns on Automatic review for the project in [Codex's settings](https://chatgpt.com/settings/code-review).
