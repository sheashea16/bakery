# Testing

This project uses the ticked tests.

## On GitHub, for every pull request

- [ ] **Type checking**: values are the kind the code expects, like a number and not text.
- [ ] **Linting**: the code follows the project's lint rules.
- [ ] **Regression**: every new behavior and fixed bug gets a test, and the test stays.
- [ ] **Mutation**: break the changed code on purpose. If no test fails, the tests are too weak.

## By Claude, before the pull request

- [ ] **Monkey testing**: use the app like a person would, look at whether everything is right, and try to break it. A bug it finds gets a regression test.
