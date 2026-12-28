---
name: pull-request
description: Write a pull request the way the person likes to read it. Use when a change is ready, or when they say what they want pull requests to look like.
---
If the project has `.bakery/pull-request.md`, follow that instead of the layout below. When the person says what they like or do not like in a pull request, write it there.

If the shell cannot find `bakery`, run `"${CLAUDE_PLUGIN_ROOT}/command/bakery"` instead.

**Mostly pictures, few words.** Someone should understand it in ten seconds.

1. **One sentence** on what is different for the person using it.
2. **What it looks like.** Before and after, side by side in a table. If nothing can be seen, show a short example of what goes in and what comes out.
3. **Where it changed.** A small mermaid drawing of the parts from `bakery map`, with the changed ones colored. Leave out parts that have nothing to do with it.
4. **How we know it works.** One line for each check and proof method, with what it showed.
5. **What to look at.** Only if something needs the person's eyes or a decision.

**Never leave out** what `bakery facts` prints: checks that did not run, whether another company's model checked it, rules skipped in the code, and rules or settings that changed. Put these where they are seen, not at the bottom in small print. It only works after `bakery check --pr` has passed.

Use plain words. No list of files, no story of how you got there. Pictures go in the branch, and the links should use the branch's address so they show up.
