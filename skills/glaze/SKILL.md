---
name: glaze
description: Refactor or clean up code without changing what it does. Use when code works but is messy, repeated, unused or hard to change, or the person says "refactor", "clean up" or "glaze".
---

# glaze

Make the code easier to change, while the project does the same thing as before:

- Each part has one clear job, and is hard to use wrong from the rest of the code.
- Nothing is written twice, and nothing unused is left. If something might still be used, ask before deleting it.
- If a rule in `taste/` says something else, the rule wins.

Each pull request:

- Cleans up one part, and only that. Moving files into better folders is for `organize`, and a bug you find gets its own pull request.
- Passes the same tests before and after. If they don't cover what that part does now, add tests that do in their own pull request first.
- Shows what got simpler, and updates `MAP.md` if a feature now needs different ones.

If the code is already clear, say so and leave it alone.
