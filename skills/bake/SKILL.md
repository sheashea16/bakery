---
name: bake
description: Turn a request into pull requests that are ready to review. Use when the person asks for something to be built or changed, or says "bake".
---

# bake

Turn the request into pull requests that are ready to review. Each one:

- Does one thing.
- Leaves the code easier to change: each part has one clear job, is hard to use wrong, and nothing is left behind that's no longer used.
- Passes the project's tests, including every kind ticked in `taste/testing.md`.
- Shows it working in the real app.

Read `MAP.md` before changing anything, and update it in the same pull request. If there is no map yet, make one like [this example](map.md) in its own pull request first.

If the project has a `taste/` folder, follow the rules in it.

If they give you a [recipe](../recipe/example.md), fit it to this project, and ask about anything it says to change that you can't work out yourself.

If there is no `taste/testing.md` yet, use the `setup` skill first. Run each ticked test where the list says.

If the pull request gets review comments, check each one against the code. Fix the real problems, and say why you skipped the rest.

Solve the real problem, not just the test. If you're stuck, say why.
