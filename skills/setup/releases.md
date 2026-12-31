# Going live

Save the rule for their pick as `taste/releases.md`, with the parts in <angle brackets> filled in from the project. Ask only about what you can't look up.

## Together, when I say so

> Changes wait on the `next` branch. `main` is the live site.
>
> - Start every branch from `next`, and point its pull request at `next`.
> - When <name> says to release, open one pull request from `next` to `main` that says what people will notice. Merge it with a merge commit, so the two branches don't drift apart. Never merge to `main` without being asked.
> - `main` goes live <by itself on Vercel, or the command that does it>.
> - It isn't done until the new version is live. Check that the deployment worked, then open <the live address> and look for the change. If it isn't there or something broke, say so, with how to undo it: <how>. Don't undo it without asking.

Set it up last, after the other setup pull requests are merged to `main`, because the reviewer only starts from there. If they are still open, finish the slides, and do this once they're merged. Then make `next` from `main`, and open one small pull request to `next` with the rule and this check:

```yaml
name: Release
on:
  pull_request:
    # Editing runs it again, so pointing the pull request at `next` is enough to pass.
    types: [opened, reopened, synchronize, edited]

permissions: {}

jobs:
  release:
    name: Only next goes to main
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - if: ${{ github.base_ref == 'main' && github.head_ref != 'next' }}
        run: |
          echo "::error::Merging to main puts the project live. Point this pull request at next instead (see taste/releases.md)."
          exit 1
```

The check starts guarding `main` with the first release. If a trigger is already set up, make it work on `next` too.

## On every merge

> Merging to `main` puts it live <by itself on Vercel, or the command that does it>.
>
> It isn't done until the new version is live. Check that the deployment worked, then open <the live address> and look for the change. If it isn't there or something broke, say so, with how to undo it: <how>. Don't undo it without asking.

This goes in the same pull request as the list of tests.
