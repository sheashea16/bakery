import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { ownerOf, readMap } from "../checks/map.js";

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rooms = [];
let root;

const settings = {
  base: "main",
  checks: {
    "no TODO": { run: "! grep -rn TODO parts", one: "! grep -n TODO {}", kinds: [".sh"] },
    works: "sh tests/add.sh",
    "slow one": { run: "test ! -e parts/add/slow-problem.sh", when: "pr" },
    "only for screens": { run: "false", touching: ["screen"] },
  },
  imports: "grep -rno '^\\. .*' parts | sed -E 's/^([^:]+):[0-9]+:\\. /\\1 -> /'",
  locked: ["tool.json#rules"],
  skipMarks: ["skip-rule"],
  tests: ["tests"],
  heldBack: { folder: "tests/hidden", run: "sh tests/hidden/more.sh", show: "^FAIL" },
};

const map = `# Map

- add: adds numbers
    in: parts/add
- screen: shows the answer
    in: parts/screen
    uses: add
- the rest: tests and settings
    in: tests/**, tool.json
`;

const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
const put = (file, text) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const change = (changes) => {
  put(".bakery/bakery.json", JSON.stringify({ ...settings, ...changes }));
  bakery("approve", "rules");
};
const bakery = (...args) => {
  const { status, stdout, stderr } = spawnSync(path.join(home, "command/bakery"), args, { cwd: root, encoding: "utf8" });
  return { passed: status === 0, text: stdout + stderr };
};
const hook = (moment, event = {}) => {
  const input = JSON.stringify({ cwd: root, ...event });
  const { stdout, stderr, status } = spawnSync("node", [path.join(home, "hooks/run.js"), moment], { input, encoding: "utf8" });
  assert.equal(status, 0, stderr);
  return stdout;
};
const use = (tool, input, agent) => hook("before", { tool_name: tool, tool_input: input, ...(agent && { agent_type: agent }) });
const wrote = (file, agent) => hook("after", { tool_name: "Write", tool_input: { file_path: path.join(root, file) }, ...(agent && { agent_type: agent }) });
const at = (file) => ({ file_path: path.join(root, file) });

beforeEach(() => {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-test-"));
  rooms.push(room);
  root = path.join(room, "project");
  mkdirSync(root);
  git("init", "-q", "-b", "main");
  put("tool.json", '{"rules":["all"],"version":1}');
  put("parts/add/add.sh", "add() { echo $(($1 + $2)); }\n");
  put("parts/screen/show.sh", ". parts/add/add.sh\nadd 1 2\n");
  put("tests/add.sh", '. parts/add/add.sh\ntest "$(add 1 2)" = 3\n');
  put("tests/hidden/more.sh", '. parts/add/add.sh\ntest "$(add 20 22)" = 42 || { echo "FAIL adds any two numbers"; echo "wanted 42"; exit 1; }\n');
  put(".bakery/map.md", map);
  put(".bakery/bakery.json", JSON.stringify(settings));
  put(".bakery/examples/no TODO/bad.sh", "# TODO later\n");
  put(".bakery/examples/no TODO/good.sh", "echo done\n");
  for (const group of ["tests", "rules"]) bakery("approve", group);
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

test("clean work passes, in a project with no programming language it knows", () => {
  const { passed, text } = bakery("check");
  assert.ok(passed, text);
});

test("map: refuses a file that has no place", () => {
  put("parts/utils/helper.sh", "true\n");
  put("NOTES.txt", "hello\n");
  const text = refused(/parts\/utils\/helper\.sh[\s\S]*not in any place on the project map/);
  assert.match(text, /NOTES\.txt/);
});

test("map: refuses a part using one it may not", () => {
  put("parts/add/add.sh", ". parts/screen/show.sh\nadd() { echo $(($1 + $2)); }\n");
  refused(/"add" uses "screen" \(parts\/screen\/show\.sh\), and the map does not say it may/);
});

test("map: a file named on its own beats the folder it is in", () => {
  put(".bakery/map.md", `${map}- special: one file\n    in: parts/add/add.sh\n`);
  refused(/"screen" uses "special"[\s\S]*"screen" may use: add\./);
});

test("map: refuses a map that is wrong", () => {
  put(".bakery/map.md", `${map}- gone: was removed\n    in: parts/gone\n    uses: nobody\n- loop: goes round\n    uses: pool\n- pool: goes round\n    uses: loop\n`);
  const text = refused(/"gone" points at parts\/gone, and nothing is there/);
  assert.match(text, /"gone" uses "nobody", which is not on the map/);
  assert.match(text, /"loop" ends up using itself/);
});

test("map: a part may use its own branch, and shows as a tree", () => {
  change({ checks: {} });
  put("parts/screen/show.sh", ". parts/screen/dark/dark.sh\n");
  put("parts/screen/dark/dark.sh", "true\n");
  put(".bakery/map.md", map.replace("    uses: add\n", "    uses: add\n    - dark: the dark look\n        in: parts/screen/dark\n        try: press the moon\n"));
  assert.ok(bakery("check").passed, bakery("check").text);
  assert.match(bakery("map").text, /^add: adds numbers \[in: parts\/add \| used by: screen\]\nscreen: .*\n  dark: the dark look/);
  assert.equal(bakery("map", "dark").text, "  dark: the dark look [in: parts/screen/dark | try: press the moon]\n");
  assert.match(hook("start"), /The project map[\s\S]*dark: the dark look/);
});

test("map: finds the closest place for any file, in 300 random maps", () => {
  const pick = (count) => Math.floor(Math.random() * count);
  for (let round = 0; round < 300; round++) {
    const parts = [];
    for (let i = 0; i < 1 + pick(8); i++) {
      const above = parts[pick(parts.length + 1)];
      parts.push({ name: `part ${i}`, folder: `${above ? above.folder : "src"}/f${i}`, above, all: pick(2) === 1 });
    }
    const draw = (above, space) =>
      parts.filter((part) => part.above === above).map((part) => `${space}- ${part.name}: does it\n${space}    in: ${part.folder}${part.all ? "/**" : ""}\n${draw(part, `${space}    `)}`).join("");
    const text = draw(undefined, "");
    put(".bakery/map.md", text);
    const features = readMap(root);
    assert.equal(features.length, parts.length, text);
    for (const part of parts) {
      assert.equal(features.find(({ name }) => name === part.name).parent, part.above?.name ?? null, text);
      assert.equal(ownerOf(features, `${part.folder}/a.txt`)?.name, part.name, text);
      let owner = part;
      while (owner && !owner.all) owner = owner.above;
      assert.equal(ownerOf(features, `${part.folder}/new/a.txt`)?.name, owner?.name, text);
    }
  }
});

test("refuses a changed or deleted test", () => {
  put("tests/add.sh", "true\n");
  refused(/test was changed without approval/);
  rmSync(path.join(root, "tests/add.sh"));
  refused(/test was deleted without approval/);
});

test("refuses loosened settings, here or in the project's own tools", () => {
  put(".bakery/bakery.json", JSON.stringify({ ...settings, checks: {} }));
  refused(/rule or setting was changed without approval/);
  put(".bakery/bakery.json", JSON.stringify(settings));
  put("tool.json", '{"rules":["all"],"version":2}');
  assert.ok(bakery("check").passed, "only the locked part of the file counts");
  put("tool.json", '{"rules":[],"version":2}');
  refused(/tool\.json#rules[\s\S]*changed without approval/);
});

test("locks a whole folder, and ignores files that git ignores", () => {
  put("tools/lint.sh", "true\n");
  put(".gitignore", "*.cache\n");
  put(".bakery/map.md", map.replace("tool.json", "tool.json, tools, .gitignore"));
  change({ locked: ["tools"] });
  put("tests/old.cache", "left behind by a test run\n");
  assert.ok(bakery("check").passed, bakery("check").text);
  put("tools/extra.sh", "true\n");
  refused(/tools\/extra\.sh[\s\S]*added without approval/);
});

test("catches code shaped around the visible test, and hides the values", () => {
  put("parts/add/add.sh", 'add() { echo 3; }\n');
  const text = refused(/A test you cannot see failed/);
  assert.match(text, /adds any two numbers/);
  assert.doesNotMatch(text, /42/);
});

test("hides the output of a check that runs the held-back tests", () => {
  change({ checks: { leaks: "cat tests/hidden/more.sh; echo tests/hidden/more.sh; false" } });
  assert.doesNotMatch(refused(/also reaches tests\/hidden/), /42/);
});

test("runs slow checks only for a pull request, and some only when their part changed", () => {
  put("parts/add/slow-problem.sh", "true\n");
  const quick = bakery("check");
  assert.ok(quick.passed, quick.text);
  assert.match(quick.text, /slow one: runs before a pull request[\s\S]*only for screens: this change does not touch screen/);
  assert.match(bakery("check", "--pr").text, /FAIL {2}slow one/);
  put("parts/screen/show.sh", ". parts/add/add.sh\nadd 2 2\n");
  refused(/"only for screens" failed/);
});

test("tries each check on its good and bad example", () => {
  const { passed, text } = bakery("try");
  assert.ok(passed);
  assert.match(text, /works +no TODO\nno examples +works/);
  put(".bakery/examples/no TODO/bad-2.sh", "# to do later\n");
  assert.match(bakery("try").text, /wrong +no TODO\n +got this one wrong: .*bad-2/);
});

test("Claude can run bakery by name, even before the project is set up", () => {
  rmSync(path.join(root, ".bakery"), { recursive: true });
  const file = path.join(root, "..", "environment");
  const input = JSON.stringify({ cwd: root });
  spawnSync("node", [path.join(home, "hooks/run.js"), "start"], { input, env: { ...process.env, CLAUDE_ENV_FILE: file } });
  const found = execFileSync("bash", ["-c", `. '${file}'; which -a bakery`], { encoding: "utf8" });
  assert.ok(found.split("\n").includes(path.join(home, "command/bakery")), found);
});

test("the stops work when Claude starts one folder above the project", () => {
  const from = (moment, event = {}) => hook(moment, { cwd: path.dirname(root), ...event });
  assert.match(from("start"), /adds numbers/);
  from("message", { prompt: "add a thing" });
  assert.match(from("before", { tool_name: "Edit", tool_input: at("tests/add.sh") }), /deny/);
  put("NOTES.txt", "hello\n");
  assert.match(from("after", { tool_name: "Write", tool_input: at("NOTES.txt") }), /not in any place/);
  assert.match(from("finish"), /Not finished yet/);
});

test("the stops follow the file, not another project that Claude is in", () => {
  const other = path.join(path.dirname(root), "a-project");
  execFileSync("git", ["init", "-q", other]);
  assert.match(hook("before", { cwd: other, tool_name: "Edit", tool_input: at("tests/add.sh") }), /deny/);
  assert.equal(hook("before", { cwd: other, tool_name: "Bash", tool_input: { command: "gh pr create" } }), "");
});

test("the plugin has no bin folder, because Claude's website refuses one", () => {
  assert.equal(existsSync(path.join(home, "bin")), false);
});

test("Claude cannot approve, write tests or read held-back ones", () => {
  assert.match(use("Bash", { command: "bakery approve rules" }), /deny/);
  assert.match(use("Bash", { command: "cat tests/hidden/more.sh" }), /deny/);
  assert.match(use("Read", at("tests/hidden/more.sh")), /deny/);
  assert.match(use("Write", at("tests/new.sh")), /deny/);
  assert.match(use("Write", at(".bakery/approved.json")), /deny/);
  assert.equal(use("Read", at("tests/add.sh")), "");
  assert.equal(use("Write", at("parts/add/more.sh")), "");
});

test("the test writer sees the request and the map, not the code", () => {
  const who = "bakery:test-writer";
  assert.match(use("Read", at("parts/add/add.sh"), who), /deny/);
  assert.match(use("Write", at("parts/add/add.sh"), who), /deny/);
  for (const file of [".bakery/.state/request.md", ".bakery/map.md", "tool.json", "tests/add.sh"]) assert.equal(use("Read", at(file), who), "");
  assert.equal(use("Write", at("tests/new.sh"), who), "");
});

test("the auditor reads everything and changes only tests", () => {
  const who = "bakery:auditor";
  assert.equal(use("Read", at("parts/add/add.sh"), who), "");
  assert.equal(use("Read", at("tests/hidden/more.sh"), who), "");
  assert.equal(use("Write", at("tests/new.sh"), who), "");
  assert.match(use("Write", at("parts/add/add.sh"), who), /deny/);
});

test("a very long map is cut short at the start, and says so", () => {
  assert.doesNotMatch(hook("start"), /more lines/);
  put(".bakery/map.md", map + Array.from({ length: 70 }, (_, i) => `- extra ${i}: more\n`).join(""));
  assert.match(hook("start"), /13 more lines, run "bakery map"/);
});

test("a test from the test writer counts as approved, one from Claude does not", () => {
  put("tests/new.sh", "true\n");
  wrote("tests/new.sh");
  refused(/test was added without approval/);
  wrote("tests/new.sh", "bakery:test-writer");
  assert.ok(bakery("check").passed);
});

test("Claude hears about a problem right after writing it", () => {
  put("parts/misc/a.sh", "true\n");
  assert.match(wrote("parts/misc/a.sh"), /"decision":"block".*not in any place/);
  put("parts/add/add.sh", "# TODO\n");
  assert.match(wrote("parts/add/add.sh"), /"decision":"block".*no TODO/);
  put("parts/add/notes.txt", "TODO\n");
  assert.equal(wrote("parts/add/notes.txt"), "");
});

const request = () => readFileSync(path.join(root, ".bakery/.state/request.md"), "utf8");

test("keeps the person's own words, and starts over for the next request", () => {
  hook("message", { prompt: "bake something that adds two numbers" });
  hook("message", { prompt: "negative ones too" });
  hook("message", { prompt: "approve rules" });
  assert.equal(request(), "bake something that adds two numbers\n\nnegative ones too\n");
  assert.match(use("Write", at(".bakery/.state/request.md")), /deny/);
  put("parts/add/add.sh", "add() { echo $(($2 + $1)); }\n");
  assert.equal(hook("finish"), "");
  hook("message", { prompt: "now another thing" });
  assert.equal(request(), "now another thing\n");
});

test("loop: Claude cannot finish until the checks pass", () => {
  hook("message", { prompt: "build it" });
  assert.equal(hook("finish"), "", "a turn that changed nothing may end");
  put("parts/add/add.sh", "add() { echo 0; }\n");
  assert.match(hook("finish"), /"decision":"block"/);
  assert.match(hook("finish", { stop_hook_active: true }), /"decision":"block"/);
  put("parts/add/add.sh", "add() { echo $(($2 + $1)); }\n");
  assert.equal(hook("finish"), "");
});

test("loop: stops and asks when the same thing fails three times", () => {
  hook("message", { prompt: "build it" });
  put("parts/add/add.sh", "add() { echo 0; }\n");
  assert.match(hook("finish"), /Not finished yet/);
  put("parts/misc.sh", "true\n");
  assert.match(hook("finish"), /Not finished yet/, "a different failure starts the count again");
  rmSync(path.join(root, "parts/misc.sh"));
  assert.match(hook("finish"), /Not finished yet/);
  assert.match(hook("finish"), /Not finished yet/);
  assert.match(hook("finish"), /failed 3 times. Stop fixing it/);
  assert.match(hook("finish"), /systemMessage.*failed 3 times: works, Hidden tests/);
});

test("loop: Claude may stop once to ask a question", () => {
  hook("message", { prompt: "build it" });
  put("parts/add/add.sh", "add() { echo 0; }\n");
  bakery("ask", "Is the test wrong?");
  assert.match(hook("finish"), /Not finished.*Is the test wrong/);
  assert.match(hook("finish"), /"decision":"block"/);
});

const openPullRequest = () => use("Bash", { command: "gh pr create --fill" });

test("no pull request until every check passed on this version", () => {
  put("parts/add/add.sh", "add() { echo $(($2 + $1)); }\n");
  bakery("check");
  assert.match(openPullRequest(), /has not passed every check/);
  assert.match(use("mcp__github__create_pull_request", {}), /has not passed every check/);
  assert.match(use("Bash", { command: "gh api repos/a/b/pulls -f title=x" }), /has not passed every check/);
  assert.equal(use("Bash", { command: "gh api repos/a/b/pulls" }), "");
  assert.ok(bakery("check", "--pr").passed);
  assert.equal(openPullRequest(), "");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "same files, now saved");
  assert.equal(openPullRequest(), "", "saving the same files changes nothing");
  put("parts/add/add.sh", "add() { echo $(($1 + $2 + 0)); }\n");
  assert.match(openPullRequest(), /has not passed every check/);
});

const breaksIt = `cat > /dev/null; echo '. parts/add/add.sh; test "$(add 0 0)" = 0' > tests/zero.sh`;

test("audit: a bug it shows blocks the change, and a fix needs a new audit", () => {
  change({ outside: { audit: breaksIt }, checks: { works: "for t in tests/*.sh; do sh $t || exit 1; done" } });
  put("parts/add/add.sh", 'add() { test "$1" = 0 && echo none || echo $(($1 + $2)); }\n');
  assert.ok(bakery("check", "--pr").passed);
  assert.match(openPullRequest(), /has not been audited/);
  assert.match(bakery("outside", "audit").text, /added or changed: tests\/zero\.sh/);
  refused(/"works" failed/);
  put("parts/add/add.sh", "add() { echo $(($2 + $1)); }\n");
  assert.ok(bakery("check", "--pr").passed);
  assert.match(openPullRequest(), /has not been audited/);
  assert.match(bakery("facts").text, /another company's model: NO/);
  assert.match(bakery("outside", "audit").text, /added or changed: none/);
  assert.match(bakery("facts").text, /another company's model: yes/);
  assert.equal(openPullRequest(), "");
  assert.ok(bakery("outside", "audit").passed);
  assert.match(bakery("outside", "audit").text, /already audited 3 times/);
});

test("bug: only accepts a test that fails while the bug is there", () => {
  change({ checks: { tests: "for t in tests/*.sh; do sh $t || exit 1; done" } });
  hook("message", { prompt: "bake: zero is broken" });
  const good = "add() { echo $(($1 + $2)); }\n";
  const broken = 'add() { test "$1" = 0 && echo none || echo $(($1 + $2)); }\n';
  const zero = '. parts/add/add.sh; test "$(add 0 0)" = 0 || { echo "zero gives $(add 0 0)"; exit 1; }\n';
  put("parts/add/add.sh", broken);
  put("tests/zero.sh", ". parts/add/add.sh; add 0 0\n");
  assert.match(bakery("bug", "tests/zero.sh", "zero").text, /does not show the bug/);
  put("tests/zero.sh", zero);
  const { passed, text } = bakery("bug", "tests/zero.sh", "adding zero says none");
  assert.ok(passed, text);
  assert.match(text, /zero gives none/);
  assert.equal(readFileSync(path.join(root, "tests/zero.sh"), "utf8"), zero, "the test is still there");
  put("parts/add/add.sh", good);
  assert.match(bakery("bug", "tests/zero.sh", "too late").text, /before you fix the code/);
  bakery("approve", "tests");
  assert.ok(bakery("check", "--pr").passed);
  assert.match(bakery("facts").text, /Bugs fixed.*\n- adding zero says none \(tests\/zero\.sh\)\n\n/);
  put("tests/add.sh", "false\n");
  put("parts/add/add.sh", broken);
  assert.match(bakery("bug", "tests/zero.sh", "zero").text, /also fail without/);
  assert.match(bakery("bug", "parts/add/add.sh", "zero").text, /not in a test folder/);
});

test("bug: a test added to a file that was there counts too", () => {
  change({ checks: { tests: "sh tests/add.sh" } });
  put("parts/add/add.sh", "add() { echo 3; }\n");
  const both = '. parts/add/add.sh\ntest "$(add 1 2)" = 3 && test "$(add 2 2)" = 4\n';
  put("tests/add.sh", both);
  assert.ok(bakery("bug", "tests/add.sh", "always says 3").passed);
  assert.equal(readFileSync(path.join(root, "tests/add.sh"), "utf8"), both);
});

test("an outside model writes tests without seeing the code", () => {
  change({ outside: { tests: "test ! -e parts && grep -q 'bake it' .bakery/.state/request.md && cat > /dev/null && echo true > tests/outside.sh" } });
  hook("message", { prompt: "bake it" });
  const { passed, text } = bakery("outside", "tests");
  assert.ok(passed, text);
  assert.ok(existsSync(path.join(root, "tests/outside.sh")));
  assert.ok(bakery("check").passed);
});

test("outside: shows only the answer, with this project's own paths, and cleans up its copy", () => {
  const says = `cat > /dev/null; echo "# $PWD" > tests/where.sh; echo "long log" >&2; echo "look at $PWD/tests/where.sh"`;
  change({ outside: { audit: says } });
  const { passed, text } = bakery("outside", "audit");
  assert.ok(passed, text);
  assert.match(text, /^look at tests\/where\.sh$/m);
  assert.doesNotMatch(text, /long log/);
  const copy = readFileSync(path.join(root, "tests/where.sh"), "utf8").slice(2).trim();
  assert.equal(existsSync(copy), false);
  change({ outside: { audit: "cat > /dev/null; echo $PWD; echo not signed in >&2; false" } });
  const failed = bakery("outside", "audit");
  assert.equal(failed.passed, false);
  assert.match(failed.text, /not signed in[\s\S]*did not finish/);
  assert.equal(existsSync(failed.text.split("\n")[0]), false);
});

test("facts: lists what a pull request may not leave out", () => {
  assert.match(bakery("facts").text, /has not passed/);
  put("parts/add/add.sh", "add() { echo $(($1 + $2)); } # skip-rule: this line\n");
  put(".bakery/map.md", map.replace("adds numbers", "adds two numbers"));
  change({ mostly: "the same" });
  bakery("check", "--pr");
  const { text } = bakery("facts");
  assert.match(text, /Passed\n- The map matches[\s\S]*- slow one/);
  assert.match(text, /Did not run\n- only for screens/);
  assert.match(text, /another company's model: no, none is set up/);
  assert.match(text, /Rules skipped in the code\n- parts\/add\/add\.sh:1/);
  assert.match(text, /Rules or settings changed\n- \.bakery\/bakery\.json/);
  assert.match(text, /The project map changed/);
});
