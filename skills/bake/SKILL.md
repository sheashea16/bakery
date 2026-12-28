---
name: bake
description: Build a feature or an app from idea to pull request with the bakery's checks. Use when the person wants something built, or says "bake".
---
The checks decide when you are done, not you. Do the steps in order.

If there is no `.bakery/bakery.json`, run `bakery setup`. Fill in what each folder is for and which folders it `mayUse`, set the test folders, and show it to the person. They approve it by typing "approve rules".

Start from what the person typed. Do not write a plan or ask them to approve one. Ask a question only if a wrong guess would waste the work.

**Only if they ask for a plan**, do this first: ask what you need to know, one question at a time, with your best guess. Write `.bakery/plans/<name>.md`: what it does, how a person reaches it, what it will not do, the names that code and tests share (functions with their types, button labels), and at the end plain examples of what happens when. Show the examples. The person types "approve plan".

1. **Tests.** Run `bakery outside tests`. If no outside model is set, use the `test-writer` agent and tell it only to write the tests. The bakery has already saved the person's words for it. Tell the person about anything it found unclear.
2. **Write.** Read the visible tests and write the code they call. You cannot edit the tests or see the held-back ones.
3. **Check.** Run `bakery check` as you go. You cannot finish until it passes. If you think a test or a rule is wrong, do not work around it: run `bakery ask "<which one and why>"` and stop.
4. **Use it.** Start the app and use it the way a person would, including badly: wrong input, twice, fast, on a small screen. Look at the pictures you take. Save them in the `pictures` folder, numbered, with names that say what they show.
5. **Audit.** Run `bakery outside audit`, or use the `auditor` agent. Fix what it showed.
6. **Pull request.** Run `bakery pr` and use the file it prints as the description. Add nothing longer than one sentence.

For a small fix, have the test writer add one test that fails because of the bug, then fix it.
