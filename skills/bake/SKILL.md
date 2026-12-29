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

If there is no `taste/testing.md` yet, ask which tests the person wants: type checking, linting, regression, mutation, monkey testing, or all five. Use checkboxes if you can. Save [this list](testing.md) there with their picks ticked, and set up any the project is missing in a separate pull request.

If nobody can answer, use type checking, linting and regression, and say so in the pull request.

Solve the real problem, not just the test. If you're stuck, say why.
