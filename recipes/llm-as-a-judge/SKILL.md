---
name: llm-as-a-judge
description: Make a model that grades your AI's answers the way you would. Use when an AI's answers are too many to read yourself.
metadata:
  title: LLM as a judge
  made-by: sheashea16
---
## What you get

A judge that reads an answer and says pass or fail, with a reason. You know how often it agrees with you, because you checked.

## What you need

- About 50 real answers from your AI, some of them bad
- An hour to grade them yourself
- A model to be the judge

## How to make it

1. **Pick one thing to judge**, like "did it make something up?" One judge for each thing.
2. **Grade the 50 yourself.** Pass or fail, and one sentence on why. This is the part that matters most.
3. **Split them.** Show the judge a few, use about half of the rest to improve it, and hide the others.
4. **Write the judge.** Tell it what pass and fail mean, using your own reasons. It gives its reason first and then pass or fail. No scores from 1 to 10, because nobody agrees on what a 6 is.
5. **Compare it with your grades.** Read every one you disagree on. Either the judge is wrong or your rule was not clear. Fix it and go again.
6. **Try the hidden ones once.** If you change the judge after that, grade new answers for the next try.

## How you know it worked

- It agrees with you on at least 9 of 10 hidden answers.
- It fails at least 9 of 10 of the hidden answers you failed. Without this, a judge that always says pass looks good.
- It fails a long, confident answer that is wrong.
- The same answer gets the same grade five times in a row.
- When the judge breaks or says something else, that counts as "not graded", never as a pass.

50 answers and 9 of 10 are places to start. With few hidden answers the number is rough, so grade more when a wrong grade would cost you.
