---
name: verify
description: Prove that a change really works, by using the app and by picking the proof methods that fit it. Use after the checks pass and before the audit.
---
Use the change the way the person would, then try to break it. Look at what comes out, and keep a picture if there is something to see. For a website, use a real browser.

A small change takes a minute or two. Look at the whole project only when the person asks for that. The bakery already ran the checks, so don't run them again.

`app` in `.bakery/bakery.json` says how to start the project, and `try` on the map says how to reach a part.

Sometimes trying it is not enough:

| The change... | Proof |
| --- | --- |
| has logic with many possible inputs | random inputs |
| has tests you are not sure about | break the code on purpose |
| has things that can happen at the same time or out of order | TLA+ |
| has one small piece that can never be wrong, like money | Lean |

[proofs.md](proofs.md) says how to do each one. Most changes need none.

Then say what you tried, what happened and what you did not try.
