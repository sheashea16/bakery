---
name: bake
description: Turn a request into pull requests that are ready to review. Use when the person asks for something to be built or changed, or says "bake".
---

# bake

Turn the request into pull requests that are ready to review. Each one:

- Does one thing.
- Passes the project's tests, including every kind ticked in `taste/testing.md`.
- Shows it working in the real app.

Read `MAP.md` before changing anything, and update it in the same pull request. If there is no map yet, make one like [this example](map.md) in its own pull request first.

If the project has a `taste/` folder, follow the rules in it.

If there is no `taste/testing.md` yet, ask which tests from [this list](testing.md) the person wants, and save it there. Run each ticked test where the list says.

If another model reviews the pull request, check each comment against the code. Fix the real problems, and say why you skipped the rest.

Solve the real problem, not just the test. If you're stuck, say why.
