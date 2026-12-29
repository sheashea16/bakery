---
name: taste
description: Save how the person likes things as a rule for this project. Use when nothing is wrong and they tell you a preference to keep, or say "taste".
---

# taste

Save the preference so it's followed from now on:

- With a lint rule or test, if one can catch it. It runs with the project's other tests, and its message says what to do instead. If old code already breaks it, ask before changing that code.
- With a rule in the project's `taste/` folder, only if it takes judgment. One short file per rule, in the person's own words, with an example if it helps.

If the project has no `taste/` folder yet, start it with a copy of the bakery's [example](../../taste/example.md). If a rule already covers the preference, update that rule instead of adding another. If a lint rule or test now covers it, delete the written one. Say what you chose and why.
