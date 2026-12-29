---
name: glaze
description: Clean up a project's folders and code without changing what it does. Use when files are in places that don't make sense, when code works but is messy, repeated, unused or hard to change, or the person says "glaze", "organize", "refactor" or "clean up".
---

# glaze

Make the project easier to change, while it does the same thing as before:

- Each feature in `MAP.md` has one folder with the same name, with its code and tests together. Shared code has its own clearly named folder, and files stay where the framework needs them. If there is no map yet, make one like [this example](../bake/map.md) first.
- Each part has one clear job, and is hard to use wrong from the rest of the code.
- Nothing is written twice, and nothing unused is left. If something might still be used, ask before deleting it.
- If a rule in `taste/` says something else, the rule wins.

Clean up what the person asked for. If they didn't say, sort the folders first, then the code that needs it most.

Each pull request:

- Does one part, and either moves files or changes the code in them, not both. A bug you find gets its own pull request.
- Passes the same tests before and after. If they don't cover what that part does now, add tests that do in their own pull request first.
- Shows the before and after, and updates `MAP.md`.

If it's already clear, say so and leave it alone.
