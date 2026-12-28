---
name: learn
description: Turn something the person did not like into a rule that is checked from now on. Use when they correct your code or style, or when the same problem shows up again.
---
Pick the first of these that works:

1. Change the code so the mistake cannot be made.
2. Turn on a rule that the project's own tools already have.
3. Limit what a part may use, in `.bakery/map.md`.
4. Write a new check for `.bakery/bakery.json`, in whatever fits this project's language.
5. Write it down as advice, only if nothing above can check it. Say so.

A new check needs a `bad` and a `good` example in `.bakery/examples/<check name>/`. Use the code the person complained about as the bad one and the code they wanted as the good one. Run `bakery try`.

If the shell cannot find `bakery`, run `"${CLAUDE_PLUGIN_ROOT}/command/bakery"` instead.

Then show the person both examples in plain words and ask if that is what they meant. They type "approve rules".
