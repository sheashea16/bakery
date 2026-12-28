# Map

- command: the `bakery` command that people, Claude and GitHub run
    in: command, action.yml
    uses: checks, setup
    try: node command/bakery check
- setup: the slides that set up the bakery in a project, and what happens behind them
    in: setup
    uses: checks
    try: node command/bakery setup
- checks: decides whether a change passes
    in: checks
- hooks: runs the checks while Claude works, and keeps it in the loop
    in: hooks
    uses: checks
    try: echo '{"cwd":"."}' | node hooks/run.js start
- skills: tells Claude how to do each step
    in: skills/**
- helpers: the test writer and the auditor, who are not the code writer
    in: agents
- recipes: how to make things that already work
    in: recipes/**
- tests: proves the bakery itself works
    in: tests
    uses: checks, setup
- plugin: how Claude Code and GitHub find all this
    in: .claude-plugin, .github/workflows, package.json, README.md, docs, .gitignore
