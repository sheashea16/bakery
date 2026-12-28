---
name: fix
description: Fix a mistake, and make it hard to repeat if it keeps happening. Use when the person corrects you or points out something wrong, or says "fix".
---

# fix

Fix the cause, not just the place it showed up. If the mistake has happened before, or breaks a rule in `taste/`, also make it hard to repeat:

- With a test or lint rule, if one can catch it. It fails on the real mistake, and its message says what to do instead.
- With one short new file in `taste/`, only if it takes judgment.

If a test or lint rule now covers a rule in `taste/`, delete that rule. Say what you chose and why.
