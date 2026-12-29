# Testing

This project uses the ticked tests.

## On GitHub, for every pull request and after every merge

Most projects:

- [ ] **Build**: the app installs, builds and starts on a clean machine.
- [ ] **Type checking**: values are the kind the code expects, like a number and not text.
- [ ] **Linting**: the code follows the project's lint rules.
- [ ] **Unit**: one small piece works on its own.
- [ ] **Integration**: pieces work together, like the code and its database.
- [ ] **End-to-end**: a whole task works from start to finish, like signing up. These are slow, so only for the few things that can't break.
- [ ] **Regression**: every new behavior and fixed bug gets a test, and the test stays.

When the project needs it:

- [ ] **Import boundaries**: each part only uses the parts it's allowed to. For projects with many parts.
- [ ] **Visual regression**: compare screenshots before and after. For projects where looks matter.
- [ ] **Security scanning**: look for leaked passwords, unsafe code and packages with known holes. For projects with logins, private data or many packages.
- [ ] **Property-based**: a rule holds for lots of made-up inputs, like "the shares add up to the bill". For math and tricky logic.
- [ ] **Fuzzing**: feed it broken and random input for a minute, and it never crashes. For code that reads files or input from strangers.
- [ ] **Differential**: the old and new versions give the same answers. For rewrites.
- [ ] **Mutation**: break the code on purpose, only where the pull request changed it. If no test fails, the tests are too weak. For code that has to be right.

## By Claude, before the pull request

- [ ] **Monkey testing**: use the app like a person would, look at whether everything is right, and try to break it. A bug it finds gets a regression test. For anything a person uses.
- [ ] **TLA+ modeling**: write down the steps and try every order they can happen in. For things that happen at the same time, like two people booking one slot.
- [ ] **Lean proof**: prove a rule is true for every input. For one small piece that can never be wrong.

TLA+ and Lean check a description of the code, not the code itself, so the code still needs its own tests.
