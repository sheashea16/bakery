---
name: learn
description: Turn something the person did not like into a rule that is checked from now on. Use when they correct your code or style, or when the same problem shows up again.
---
Pick the first of these that works:

1. Change the code so the mistake cannot be made.
2. Turn on a rule that the project's own linter already has.
3. Limit a folder in `.bakery/bakery.json` (`mayUse`, or the folder list itself).
4. Write a rule in `.bakery/rules/<name>.yml` for ast-grep. Copy the shape of the ones in the bakery's `rules/` folder. The message says what is wrong, and the note has one `Why:` line and one `Fix:` line. Start it with `severity: warning`.
5. Write it down as advice, only if nothing above can check it. Say so.

A new rule needs an example file with the same name in `.bakery/rule-examples/`. Use the code the person complained about as the bad example and the code they wanted as the good one. Run `bakery test-rules`.

Then show the person both examples in plain words and ask if that is what they meant. They type "approve rules". Once it has been right a few times, offer to make it block by changing the severity to `error`. `bakery keep <name>` makes it apply to all their projects; only they can run it.
