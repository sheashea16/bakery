---
name: bake
description: Build a feature, a fix or an app with the bakery's loop, from request to pull request. Use when the person wants something built, or says "bake".
---
```
tests -> write -> check -> use it -> audit -> pull request
           ^        |         |         |
           └────────┴─────────┴─────────┘
                 a problem? go back
```

The checks decide when you are done, not you. If there is no `.bakery/bakery.json`, ask the person to run `bakery setup` in their terminal, or use the `set-up` skill.

`steps` in `.bakery/bakery.json` is what the person picked. Skip **Tests**, **Use it** or **Audit** when `tests`, `app` or `audit` is not in it. Without `steps`, do everything.

If the shell cannot find `bakery`, run `"${CLAUDE_PLUGIN_ROOT}/command/bakery"` instead.

Start from what the person typed. Do not write a plan or ask them to approve one. Ask a question only if a wrong guess would waste the work.

1. **Tests.** Have the `test-writer` agent write them. Tell it only to write the tests: the bakery already saved the person's words for it. If `outside.tests` is set in `.bakery/bakery.json`, run `bakery outside tests` instead. Tell the person about anything it found unclear.
2. **Write.** Read the project map, then open only the parts you need. Read the visible tests and write the code they call, the way the code around it is written. You cannot edit the tests or see the held-back ones.
3. **Check.** Run `bakery check` until it passes.
4. **Use it.** Follow the `verify` skill: use the app like a person would, and pick the proof methods that fit this change. Found a bug? It gets a test before it gets fixed, see below. When it works, run `bakery used "<what you tried and what happened>"`.
5. **Audit.** Run `bakery outside audit`. If no outside model is set, use the `auditor` agent. Every problem it shows is now a failing test, so go back to 2.
6. **Pull request.** Run `bakery check --pr`, then follow the `pull-request` skill.

When the same thing fails three times, the bakery tells you to stop. Say what fails, what you tried and what you need. If you think a test or a rule is wrong, do not work around it: run `bakery ask "<which one and why>"` and stop.

**For a small fix**, start with the test for the bug, then go to 2.

**Every bug gets a test before it gets fixed**, one bug at a time, unless the person turned tests off. The test writer adds it. (The audit already shows its own tests failing.) Before you change any code, run `bakery bug <test file> "<what goes wrong>"`: it only accepts a test that fails while the bug is there. Then go to 2. The test stays, so the bug cannot come back.

**Only if they ask for a plan**, do this first: ask what you need to know, one question at a time, with your best guess. Write `.bakery/plans/<name>.md`: what it does, how a person reaches it, what it will not do, the names that code and tests share, and at the end plain examples of what happens when. Show the examples. The person types "approve plan".
