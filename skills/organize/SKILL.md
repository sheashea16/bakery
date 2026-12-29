---
name: organize
description: Organize a project's folders so Claude can find things without searching everywhere. Use when files are in places that don't make sense, or the person says "organize".
---

# organize

Organize the folders so you can go straight to the code for any feature, without searching the whole project:

- Each feature in `MAP.md` has one folder with the same name, with its code and tests together. If there is no map yet, make one like [this example](../bake/map.md) first.
- Code that several features share has its own clearly named folder.
- Files stay where the framework or tools need them.
- If a rule in `taste/` says something else about folders, the rule wins.

Each pull request:

- Moves one feature, and changes only what the move needs, like imports. Nothing is deleted, and the project does the same thing as before.
- Passes the project's tests.
- Shows the folders before and after, and updates `MAP.md`.

If the folders already make sense, say so and leave them alone.
