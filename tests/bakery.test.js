import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rooms = [];
let root;

const settings = {
  base: "main",
  mainFolderFiles: ["package.json"],
  folders: {
    "src/rules": { what: "the rules", mayUse: [] },
    "src/screen": { what: "what people see", mayUse: ["src/rules"] },
    tests: { what: "tests" },
    "tests/held-back": { what: "tests the code writer cannot see" },
  },
  commands: { test: "node --test tests/*.test.js" },
  tests: ["tests"],
  heldBack: { folder: "tests/held-back", run: "node --test --test-reporter=tap tests/held-back/*.js | sed -n 's/^not ok [0-9]* - /FAIL /p' | (! grep .)" },
};

const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
const put = (file, text) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const environment = () => ({ ...process.env, BAKERY_PERSONAL: path.join(root, "../personal"), NODE_TEST_CONTEXT: undefined });
const bakery = (...args) => {
  const { status, stdout, stderr } = spawnSync(path.join(home, "bin/bakery"), args, { cwd: root, encoding: "utf8", env: environment() });
  return { passed: status === 0, text: stdout + stderr };
};
const hook = (moment, event) => {
  const input = JSON.stringify({ cwd: root, ...event });
  const { stdout, stderr, status } = spawnSync("node", [path.join(home, "hooks/run.js"), moment], { input, encoding: "utf8", env: environment() });
  assert.equal(status, 0, stderr);
  return stdout;
};
const use = (tool, input, agent) => hook("before", { tool_name: tool, tool_input: input, ...(agent && { agent_type: agent }) });

beforeEach(() => {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-test-"));
  rooms.push(room);
  root = path.join(room, "project");
  mkdirSync(root);
  git("init", "-q", "-b", "main");
  put("package.json", '{"type":"module"}');
  put("src/rules/add.js", "export const add = (a, b) => a + b;\n");
  put("src/screen/show.js", 'import { add } from "../rules/add.js";\nexport const show = () => String(add(1, 2));\n');
  put("tests/add.test.js", 'import assert from "node:assert";\nimport { test } from "node:test";\nimport { add } from "../src/rules/add.js";\ntest("adds", () => assert.equal(add(1, 2), 3));\n');
  put("tests/held-back/more.js", 'import assert from "node:assert";\nimport { test } from "node:test";\nimport { add } from "../../src/rules/add.js";\ntest("adds any two numbers", () => assert.equal(add(20, 22), 42));\n');
  put(".bakery/bakery.json", JSON.stringify(settings));
  put(".bakery/plans/add.md", "add(1, 2) gives 3\n");
  for (const group of ["plan", "tests", "rules"]) bakery("approve", group);
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "start");
});

after(() => rooms.forEach((room) => rmSync(room, { recursive: true, force: true })));

function refused(expected) {
  const { passed, text } = bakery("check");
  assert.equal(passed, false, "the check should have refused this");
  assert.match(text, expected);
  return text;
}

test("clean work passes", () => {
  const { passed, text } = bakery("check");
  assert.ok(passed, text);
});

test("refuses a file in a folder that is not listed", () => {
  put("src/utils/helper.js", "export const one = 1;\n");
  refused(/src\/utils\/ is not in the folder list/);
});

test("refuses a loose file in the main folder", () => {
  put("NOTES.md", "I changed some things\n");
  refused(/loose in the main folder/);
});

test("refuses a folder using one it may not", () => {
  put("src/rules/add.js", 'import { show } from "../screen/show.js";\nexport const add = (a, b) => a + b;\nexport const text = show;\n');
  const text = refused(/src\/rules\/ is not allowed to use src\/screen\//);
  assert.match(text, /need each other/);
});

test("refuses a swallowed error", () => {
  put("src/rules/load.js", "export function load(read) {\n  try {\n    return read();\n  } catch {}\n}\n");
  refused(/An error is caught here and nothing happens/);
});

test("refuses a test changed behind the bakery's back", () => {
  put("tests/add.test.js", 'import { test } from "node:test";\ntest("adds", () => {});\n');
  refused(/test was changed without approval/);
});

test("refuses a deleted test", () => {
  rmSync(path.join(root, "tests/add.test.js"));
  refused(/test was deleted without approval/);
});

test("refuses loosened settings", () => {
  put(".bakery/bakery.json", JSON.stringify({ ...settings, commands: {} }));
  refused(/rule or setting was changed without approval/);
});

test("refuses a project check hollowed out in package.json or its own settings", () => {
  put("package.json", '{"type":"module","scripts":{"lint":"eslint src"}}');
  put(".bakery/bakery.json", JSON.stringify({ ...settings, mainFolderFiles: ["package.json", "eslint.config.js"] }));
  put("eslint.config.js", "export default [];\n");
  bakery("approve", "rules");
  assert.ok(bakery("check").passed);
  put("package.json", '{"type":"module","scripts":{"lint":"true"}}');
  refused(/script "lint"[\s\S]*changed without approval/);
  put("package.json", '{"type":"module","scripts":{"lint":"eslint src"},"dependencies":{}}');
  assert.ok(bakery("check").passed);
  put("eslint.config.js", "export default [{ ignores: ['**'] }];\n");
  refused(/eslint\.config\.js[\s\S]*changed without approval/);
});

test("refuses a plan changed after approval", () => {
  put(".bakery/plans/add.md", "add(1, 2) gives anything\n");
  refused(/plan was changed without approval/);
});

test("catches code shaped around the visible test, and hides the values", () => {
  put("src/rules/add.js", "export const add = (a, b) => (a === 1 && b === 2 ? 3 : 0);\n");
  const text = refused(/A test you cannot see failed/);
  assert.match(text, /adds any two numbers/);
  assert.doesNotMatch(text, /42|20, 22/);
});

test("hides the output of a project check that runs the held-back tests", () => {
  put(".bakery/bakery.json", JSON.stringify({ ...settings, commands: { test: "cat tests/held-back/more.js; echo tests/held-back/more.js; false" } }));
  bakery("approve", "rules");
  const text = refused(/also reaches tests\/held-back/);
  assert.doesNotMatch(text, /20, 22/);
});

test("Claude cannot approve, write tests or read held-back ones", () => {
  assert.match(use("Bash", { command: "bakery approve rules" }), /deny/);
  assert.match(use("Bash", { command: "cat tests/held-back/more.js" }), /deny/);
  assert.match(use("Read", { file_path: path.join(root, "tests/held-back/more.js") }), /deny/);
  assert.match(use("Write", { file_path: path.join(root, "tests/new.test.js") }), /deny/);
  assert.match(use("Write", { file_path: path.join(root, ".bakery/approved.json") }), /deny/);
  assert.equal(use("Read", { file_path: path.join(root, "tests/add.test.js") }), "");
  assert.equal(use("Write", { file_path: path.join(root, "src/rules/more.js") }), "");
});

test("the test writer sees the plan and not the code", () => {
  const who = "bakery:test-writer";
  assert.match(use("Read", { file_path: path.join(root, "src/rules/add.js") }, who), /deny/);
  assert.match(use("Write", { file_path: path.join(root, "src/rules/add.js") }, who), /deny/);
  assert.equal(use("Read", { file_path: path.join(root, ".bakery/plans/add.md") }, who), "");
  assert.equal(use("Read", { file_path: path.join(root, "package.json") }, who), "");
  assert.equal(use("Write", { file_path: path.join(root, "tests/new.test.js") }, who), "");
});

const request = () => readFileSync(path.join(root, ".bakery/.state/request.md"), "utf8");

test("works without a plan, from the person's own words", () => {
  rmSync(path.join(root, ".bakery/plans"), { recursive: true });
  bakery("approve", "plan");
  hook("message", { prompt: "bake something that adds two numbers" });
  hook("message", { prompt: "negative ones too" });
  hook("message", { prompt: "approve rules" });
  assert.equal(request(), "bake something that adds two numbers\n\nnegative ones too\n");
  const file = path.join(root, ".bakery/.state/request.md");
  assert.equal(use("Read", { file_path: file }, "bakery:test-writer"), "");
  assert.match(use("Write", { file_path: file }), /deny/);
  assert.ok(bakery("check").passed);
});

test("a finished request does not leak into the next one", () => {
  hook("message", { prompt: "bake the first thing" });
  put("src/rules/add.js", "export const add = (a, b) => b + a;\n");
  assert.equal(hook("finish", {}), "");
  hook("message", { prompt: "now another thing" });
  assert.equal(request(), "now another thing\n");
  hook("message", { prompt: "/bakery:bake a third" });
  assert.equal(request(), "/bakery:bake a third\n");
});

test("a test from the test writer counts as approved, one from Claude does not", () => {
  put("tests/new.test.js", 'import { test } from "node:test";\nimport "../src/rules/add.js";\ntest("loads", () => {});\n');
  const event = { tool_name: "Write", tool_input: { file_path: path.join(root, "tests/new.test.js") } };
  hook("after", event);
  refused(/test was added without approval/);
  hook("after", { ...event, agent_type: "bakery:test-writer" });
  assert.ok(bakery("check").passed);
});

test("Claude hears about a problem right after writing it", () => {
  put("src/misc/a.js", "export const a = 1;\n");
  const text = hook("after", { tool_name: "Write", tool_input: { file_path: path.join(root, "src/misc/a.js") } });
  assert.match(text, /"decision":"block".*src\/misc/);
});

test("a rule that only warns does not block", () => {
  put(".bakery/rules/no-comments.yml", "id: no-comments\nlanguage: Tsx\nseverity: warning\nmessage: A comment.\nrule: { kind: comment }\n");
  bakery("approve", "rules");
  put("src/rules/add.js", "// adds\nexport const add = (a, b) => a + b;\n");
  const text = hook("after", { tool_name: "Write", tool_input: { file_path: path.join(root, "src/rules/add.js") } });
  assert.match(text, /Only a warning/);
  assert.doesNotMatch(text, /"decision":"block"/);
  assert.ok(bakery("check").passed);
});

test("Claude cannot finish until the checks pass", () => {
  hook("message", { prompt: "build it" });
  assert.equal(hook("finish", {}), "", "a turn that changed nothing may end");
  put("src/rules/add.js", "export const add = () => 0;\n");
  assert.match(hook("finish", {}), /"decision":"block"/);
  assert.match(hook("finish", { stop_hook_active: true }), /"decision":"block"/);
  put("src/rules/add.js", "export const add = (a, b) => b + a;\n");
  assert.equal(hook("finish", {}), "");
});

test("Claude may stop once to ask a question", () => {
  hook("message", { prompt: "build it" });
  put("src/rules/add.js", "export const add = () => 0;\n");
  bakery("ask", "Is the test wrong?");
  assert.match(hook("finish", {}), /Not finished.*Is the test wrong/);
  assert.match(hook("finish", {}), /"decision":"block"/);
});

test("the person approves by saying so", () => {
  put(".bakery/plans/add.md", "add(1, 2) gives 3, always\n");
  assert.equal(bakery("check").passed, false);
  hook("message", { prompt: "approve plan, looks good" });
  assert.ok(bakery("check").passed);
});

test("an outside model writes tests without seeing the code", () => {
  hook("message", { prompt: "bake it" });
  const stand_in = 'test ! -e src && grep -q "bake it" .bakery/.state/request.md && cat > /dev/null && mkdir -p tests && printf \'import { test } from "node:test";\\ntest("outside", () => {});\\n\' > tests/outside.test.js';
  put(".bakery/bakery.json", JSON.stringify({ ...settings, outside: { tests: stand_in } }));
  bakery("approve", "rules");
  const { passed, text } = bakery("outside", "tests");
  assert.ok(passed, text);
  assert.ok(existsSync(path.join(root, "tests/outside.test.js")));
  assert.ok(bakery("check").passed);
});

test("the pull request shows skipped rules and changed settings", () => {
  put("src/rules/load.js", "export function load(read) {\n  try {\n    return read();\n    // ast-grep-ignore: swallowed-error\n  } catch {}\n}\n");
  put(".bakery/bakery.json", JSON.stringify({ ...settings, pr: ["skips", "rules", "map", "checks"] }));
  bakery("approve", "rules");
  const { passed, text } = bakery("pr");
  assert.ok(passed, text);
  const body = readFileSync(text.trim(), "utf8");
  assert.match(body, /Rules skipped[\s\S]*load\.js:4[\s\S]*Rules or settings changed[\s\S]*mermaid[\s\S]*What was checked/);
});

test("setup reads the project it is in", () => {
  rmSync(path.join(root, ".bakery"), { recursive: true });
  put("package.json", '{"type":"module","scripts":{"test":"node --test"}}');
  assert.ok(bakery("setup").passed);
  const made = JSON.parse(readFileSync(path.join(root, ".bakery/bakery.json"), "utf8"));
  assert.deepEqual(Object.keys(made.folders), ["src/rules", "src/screen", "tests", "tests/held-back"]);
  assert.deepEqual(made.commands, { test: "npm run --silent test" });
});
