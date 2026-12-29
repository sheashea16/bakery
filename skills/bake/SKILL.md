---
name: bake
description: Turn a request into pull requests that are ready to review. Use when the person asks for something to be built or changed, or says "bake".
---

# bake

Turn the request into pull requests that are ready to review. Each one:

- Does one thing.
- Passes the project's tests, including every kind ticked in `taste/testing.md`.
- Shows it working in the real app.

If the project has a `taste/` folder, follow the rules in it.

If there is no `taste/testing.md` yet, ask which tests from [this list](testing.md) the person wants, and save it there. The ticked tests run on GitHub for every pull request, except monkey testing, which you do yourself.

Solve the real problem, not just the test. If you're stuck, say why.
