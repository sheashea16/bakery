import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { checkMap } from "../checks/map.js";
import { problemLines, readOld, recordOld } from "../checks/old.js";
import { readConfig, runShell } from "../checks/project.js";
import { describeProblems, tryChecks } from "../checks/run.js";

const runOf = (check) => (typeof check === "string" ? check : check.run);

// Each step says what Claude has to write, and how the bakery sees for itself that it works.
export const steps = {
  map: {
    label: "Map",
    works: (root) => describeProblems(checkMap(root, { imports: null })),
  },

  lint: {
    label: "Lint",
    ask: `Do part 3 of the guide below, without the tests: the checks that the code follows the rules. Also set "imports", so files stay where they belong.
- Add what this project already uses, like its linter and its types. Then the ideas from the guide.
- You cannot change the project's own files. Put scripts in .bakery/checks/ and extra linter settings there too.
- Every check prints one line for each problem, as "file:line: what is wrong", and ends with an exit code other than 0. That is how the bakery leaves old problems alone.
- Leave the .bakery folder out of every "run".
- Add what the commands need to .github/workflows/bakery-check.yml.`,
    works: lintWorks,
  },

  tests: {
    label: "Tests",
    ask: `Set up the tests in .bakery/bakery.json: the folders in "tests", and the command as the check named "tests". Use the project's own command, and run it once, not in a mode that waits for changes.
- If there are no tests yet, choose the folder and the command they will use, and let the command pass while the folder is empty.
- Add what the command needs to .github/workflows/bakery-check.yml.`,
    works: testsWork,
  },

  app: {
    label: "Use the app",
    ask: `Set "app" in .bakery/bakery.json to one line that says how to start this project and where to look, so Claude can use it like a person would. If it is not an app, say how a person tries it. Then give every part of .bakery/map.md that a person can reach a "try" line.`,
    works: (root) => (readConfig(root).app ? describeProblems(checkMap(root, readConfig(root))) : '"app" is still missing in .bakery/bakery.json.'),
  },
};

function lintWorks(root) {
  const config = readConfig(root);
  const checks = Object.entries(config.checks).filter(([name]) => name !== "tests");
  if (!checks.length) return "There are no checks in .bakery/bakery.json yet.";
  const wrong = tryChecks(root).filter(({ state }) => state === "wrong").map(({ name, wrong }) => `"${name}" gets its own examples wrong: ${wrong.join(", ")}`);
  if (wrong.length) return wrong.join("\n");
  const failed = checks.flatMap(([name, check]) => {
    const before = readOld(root)[name];
    const { ok, output, found } = before ? look(root, runOf(check)) : recordOld(root, name, runOf(check));
    const own = found.filter(({ file }) => file.startsWith(".bakery/"));
    if (own.length) return [`"${name}" also looks inside .bakery. Leave that folder out:\n${own[0].line}`];
    return ok || found.length ? [] : [`"${name}" fails without a "file:line: what is wrong" line:\n${output.slice(-1500)}`];
  });
  return failed.join("\n\n") || describeProblems(checkMap(root, config));
}

function look(root, command) {
  const { ok, output } = runShell(root, command);
  return { ok, output, found: problemLines(root, output) };
}

function testsWork(root) {
  const { checks, tests } = readConfig(root);
  if (!tests.length) return '"tests" in .bakery/bakery.json does not name a folder yet.';
  if (!checks.tests) return 'There is no check named "tests" in .bakery/bakery.json yet.';
  const { ok, output } = runShell(root, runOf(checks.tests));
  return ok ? "" : `The tests do not pass:\n${output.slice(-3000)}`;
}

// The checks can take minutes. In a worker, the slides keep moving and Ctrl+C keeps working.
export function tryStep(root, name) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { root, step: name } });
    worker.once("message", resolve);
    worker.once("error", reject);
  });
}

if (!isMainThread && workerData?.step) {
  const { root, step } = workerData;
  let problem;
  try {
    problem = readConfig(root)?.broken ?? steps[step].works(root);
  } catch (error) {
    problem = `The bakery could not read what you wrote: ${error.message}`;
  }
  parentPort.postMessage(problem || null);
}
