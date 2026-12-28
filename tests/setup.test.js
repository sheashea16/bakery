import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { lookAt } from "../setup/look.js";
import { readLink, saveRecipe } from "../setup/recipes.js";
import { setUp } from "../setup/setup.js";
import { plain, wrap } from "../setup/slides.js";

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rooms = [];
const realPath = process.env.PATH;
let root;
let tools;

const map = "- app: greets people\n    in: src\n- the rest: tests and settings\n    in: tests, .github/workflows, README.md\n";
const lint = { run: "! grep -rn TODO src", one: "! grep -Hn TODO {}", kinds: [".sh"] };

// Stands in for Claude Code. It answers each step the way a script in the test says, and keeps what it was called with.
const standIn = `#!/usr/bin/env node
const fs = require("fs");
const args = process.argv.slice(2);
const script = JSON.parse(fs.readFileSync(__dirname + "/script.json", "utf8"));
fs.appendFileSync(__dirname + "/calls", JSON.stringify(args) + "\\n");
if (args[0] === "auth") process.exit(script.signedOut ? 1 : 0);
if (args[0] === "plugin") return console.log("[]");
const asked = fs.readFileSync(0, "utf8");
const step = asked.includes("First step") ? "look" : asked.includes("The map is not right") ? "map" : asked.includes("part 3 of the guide") ? "lint" : asked.includes("Set up the tests") ? "tests" : asked.includes('Set "app"') ? "app" : "again";
const settings = ".bakery/bakery.json";
if (script.write[step]) fs.writeFileSync(settings, JSON.stringify({ ...JSON.parse(fs.readFileSync(settings)), checks: { ...JSON.parse(fs.readFileSync(settings)).checks, ...script.write[step].checks }, ...script.write[step].settings }));
if (script.hang === step) return setTimeout(() => {}, 60000);
console.log(JSON.stringify({ session_id: "s1", is_error: false, result: "done", structured_output: { map: script.maps[step] } }));
`;

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe" });
const put = (file, text) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const read = (file) => readFileSync(path.join(root, file), "utf8");
const has = (file) => existsSync(path.join(root, file));
const bakery = (...args) => {
  const { status, stdout, stderr } = spawnSync(path.join(home, "bin/bakery"), args, { cwd: root, encoding: "utf8" });
  return { passed: status === 0, text: stdout + stderr };
};
const before = (command) => {
  const input = JSON.stringify({ cwd: root, tool_name: "Bash", tool_input: { command } });
  return spawnSync("node", [path.join(home, "hooks/run.js"), "before"], { input, encoding: "utf8" }).stdout;
};
const claude = (changes = {}) => {
  const script = {
    maps: { look: map, map },
    write: { lint: { checks: { "no TODO": lint } }, tests: { checks: { tests: "sh tests/greet.sh" }, settings: { tests: ["tests"] } }, app: { settings: { app: "sh src/greet.sh" } } },
  };
  writeFileSync(path.join(tools, "script.json"), JSON.stringify({ ...script, ...changes }));
};
const calls = () => readFileSync(path.join(tools, "calls"), "utf8").trim().split("\n").map((line) => JSON.parse(line));

beforeEach(() => {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-setup-test-"));
  rooms.push(room);
  root = path.join(room, "project");
  tools = path.join(room, "tools");
  mkdirSync(root);
  mkdirSync(tools);
  writeFileSync(path.join(tools, "claude"), standIn);
  chmodSync(path.join(tools, "claude"), 0o755);
  process.env.PATH = `${tools}:${realPath}`;
  claude();
  git("init", "-q", "-b", "main");
  put("README.md", "hello\n");
  put("src/greet.sh", "echo hello # TODO say the name\necho bye # TODO wave\n");
  put("tests/greet.sh", 'test "$(sh src/greet.sh | head -1)" = hello\n');
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "start");
});

after(() => {
  process.env.PATH = realPath;
  rooms.forEach((room) => rmSync(room, { recursive: true, force: true }));
});

const enter = "\r";
const down = "\x1b[B";
const stop = "\x03";

// Waits for each text to be on the screen, then presses the keys that go with it. Answers with everything that was shown.
async function person(...moves) {
  const input = Object.assign(new PassThrough(), { isTTY: true, setRawMode() {} });
  const output = Object.assign(new PassThrough(), { columns: 80, rows: 24 });
  let shown = "";
  let from = 0;
  output.on("data", (data) => {
    shown += data;
    while (moves.length && shown.slice(from).includes(moves[0][0])) {
      from = shown.length;
      const [, ...keys] = moves.shift();
      keys.forEach((key, index) => setTimeout(() => input.write(key), 30 * (index + 1)));
    }
  });
  const status = await setUp(root, { input, output, env: { NO_COLOR: "1" } });
  assert.deepEqual(moves, [], `never got there. The screen said:\n${shown.slice(-600)}`);
  const last = shown.split("\x1b[?1049l")[1];
  return { status, shown, last };
}

const question = "What has to pass before a PR?";
const recipes = "Load a recipe?";

test("setup: writes everything, leaves old problems alone, and the project passes", async () => {
  const { status, shown, last } = await person([question, enter], [recipes, enter]);
  assert.equal(status, 0);
  assert.match(shown, /██████╗[\s\S]*Looking around your project/);
  assert.match(shown, /> \[x\] Lint\r?\n +\[x\] Tests\r?\n +\[x\] Use the app\r?\n +\[ \] ChatGPT audit/);
  assert.match(last, /You're set up\.\s+Lint, tests and app check are on\.\s+2 old problems left alone\.\s+Open Claude Code, then type \/bake/);
  assert.deepEqual(JSON.parse(read(".bakery/bakery.json")).steps, ["lint", "tests", "app"]);
  assert.ok(has(".github/workflows/bakery-check.yml"));
  assert.ok(bakery("check").passed, bakery("check").text);
  assert.equal(git("diff", "HEAD"), "", "the project's own files stay as they were");
});

test("setup: Claude gets no way to run commands, and may only write the bakery's files", async () => {
  await person([question, enter], [recipes, enter]);
  const talks = calls().filter(([first]) => first === "-p");
  assert.equal(talks.length, 4);
  const [look, ...steps] = talks;
  assert.equal(look[look.indexOf("--tools") + 1], "", "looking around opens no files");
  for (const args of steps) {
    assert.equal(args[args.indexOf("--tools") + 1], "Read,Grep,Glob,Edit,Write");
    assert.equal(args[args.indexOf("--permission-mode") + 1], "dontAsk");
    assert.deepEqual(args.filter((word) => word.startsWith("Edit(")), ["Edit(.bakery/**)", "Edit(.github/workflows/bakery-check.yml)"]);
  }
});

test("look: one page that says what is where, and leaves hidden files closed", () => {
  put(".env.example", "KEY=very-secret\n");
  put("src/deep/er/one.sh", "echo deeper\n");
  put("src/picture.png", "\0\0");
  const page = lookAt(root);
  assert.match(page, /^6 files\./);
  assert.match(page, /\. \(2\): \.env\.example, README\.md/);
  assert.match(page, /src\/deep\/er \(1\): one\.sh/);
  assert.match(page, /README\.md, the start:\nhello/);
  assert.match(page, /src\/greet\.sh\n    echo hello/);
  assert.doesNotMatch(page, /very-secret/);
});

test("look: the page stays small in a huge project, and still names every top folder", () => {
  for (let part = 0; part < 20; part++) for (let i = 0; i < 100; i++) put(`part${part}/some/folder${i}/file.txt`, `${"a long line ".repeat(30)}\n`.repeat(5));
  const page = lookAt(root);
  assert.ok(page.length < 23000, `${page.length}`);
  for (let part = 0; part < 20; part++) assert.match(page, new RegExp(`^part${part}/`, "m"));
});

test("setup: only what was picked is set up", async () => {
  const { last } = await person([question, " ", down, down, " ", down, " ", enter], [recipes, enter]);
  const settings = JSON.parse(read(".bakery/bakery.json"));
  assert.deepEqual(settings.steps, ["tests", "audit"]);
  assert.deepEqual(Object.keys(settings.checks), ["tests"]);
  assert.match(settings.outside.audit, /^codex exec/);
  assert.match(last, /Tests and ChatGPT audit are on\.[\s\S]*The audit needs Codex/);
});

test("setup: stopping halfway puts everything back", async () => {
  claude({ hang: "tests" });
  const { status, last } = await person([question, enter], ["✓ Lint", stop]);
  assert.equal(status, 1);
  assert.match(last, /Stopped\. Nothing was changed\./);
  assert.equal(git("status", "--short", "-uall"), "");
  assert.equal(has(".github"), false);
});

test("setup: stopping at the question writes nothing", async () => {
  const { status } = await person([question, stop]);
  assert.equal(status, 1);
  assert.equal(has(".bakery"), false);
});

test("setup: says so when the tests do not pass today, and sets up the rest", async () => {
  put("tests/greet.sh", "false\n");
  const { status, last } = await person([question, enter], [recipes, enter]);
  assert.equal(status, 0);
  assert.match(last, /Lint and app check are on\.[\s\S]*Tests: not on\. They do not pass today/);
  assert.deepEqual(JSON.parse(read(".bakery/bakery.json")).steps, ["lint", "app"]);
  assert.ok(bakery("check").passed, bakery("check").text);
});

test("setup: Claude gets told when its map is wrong, and can fix it", async () => {
  claude({ maps: { look: map.replace(", README.md", ""), map } });
  await person([question, enter], [recipes, enter]);
  assert.match(read(".bakery/map.md"), /README\.md/);
});

test("setup: stops when Claude Code is not signed in, or nobody is at the terminal", async () => {
  claude({ signedOut: true });
  const { status, last } = await person();
  assert.equal(status, 1);
  assert.match(last, /not signed in/);
  assert.equal(has(".bakery"), false);
  const alone = bakery("setup");
  assert.equal(alone.passed, false);
  assert.match(alone.text, /yourself, in a terminal/);
  assert.match(before("true"), /^$/);
});

test("recipe: nothing is saved without a yes, and Save for later saves it", async () => {
  await person([question, enter], [recipes, down, enter], ["Build it now", down, down, enter], [recipes, enter]);
  assert.equal(has("recipes"), false);
  const { last } = await person([question, enter], [recipes, down, enter], ["You need:", down, enter]);
  assert.match(last, /LLM as a judge is saved in recipes\//);
  assert.ok(has("recipes/llm-as-a-judge/SKILL.md"));
  assert.ok(bakery("check").passed, bakery("check").text);
});

test("recipe: reads GitHub links and nothing else", () => {
  const from = (link) => readLink(link)?.address;
  assert.equal(from("https://github.com/ann/cakes"), "https://github.com/ann/cakes.git");
  assert.equal(from("github.com/ann/cakes.git"), "https://github.com/ann/cakes.git");
  assert.deepEqual(readLink("https://github.com/ann/cakes/tree/main/recipes/pie"), { owner: "ann", address: "https://github.com/ann/cakes.git", branch: "main", folder: "recipes/pie" });
  assert.equal(readLink("https://github.com/ann/cakes/blob/main/recipes/pie/SKILL.md").folder, "recipes/pie");
  for (const link of ["", "hello", "http://github.com.evil.com/a/b", "https://example.com/ann/cakes", "--upload-pack=x", "https://github.com/ann/cakes/tree/--config/x", "https://github.com/ann/cakes/tree/main/../../x"]) assert.equal(readLink(link), null, link);
});

test("recipe: a stranger's folder cannot bring links to other files, or change one you have", () => {
  put(".bakery/map.md", map);
  const theirs = path.join(tools, "pie");
  mkdirSync(theirs);
  writeFileSync(path.join(theirs, "SKILL.md"), "pie\n");
  symlinkSync("/etc/passwd", path.join(theirs, "notes"));
  assert.equal(saveRecipe(root, { folder: theirs, name: "pie", from: "https://github.com/ann/cakes.git" }), true);
  assert.equal(has("recipes/pie/notes"), false);
  assert.match(read("recipes/pie/from.txt"), /ann\/cakes/);
  put("recipes/pie/SKILL.md", "my pie\n");
  assert.equal(saveRecipe(root, { folder: theirs, name: "pie" }), false);
  assert.equal(read("recipes/pie/SKILL.md"), "my pie\n");
});

test("slides: a stranger's text cannot move the cursor, and lines fit", () => {
  assert.equal(plain("a\x1b[2Jb\u202ec\nd"), "a [2Jb c\nd");
  for (const line of wrap("one two three four\n\nfive", 9)) assert.ok(line.length <= 9, line);
  assert.deepEqual(wrap("one two three four\n\nfive", 9), ["one two", "three", "four", "", "five"]);
});

test("old problems: moving one is fine, a new, copied or changed one is not", async () => {
  await person([question, enter], [recipes, enter]);
  const start = read("src/greet.sh");
  put("src/greet.sh", `echo hello\n\n${start}`);
  assert.ok(bakery("check").passed, bakery("check").text);
  const refused = (text, expected) => {
    put("src/greet.sh", text);
    const { passed, text: said } = bakery("check");
    assert.equal(passed, false);
    assert.match(said, expected);
    return said;
  };
  assert.doesNotMatch(refused(`${start}echo more # TODO more\n`, /src\/greet\.sh:3:echo more/), /greet\.sh:1:/);
  refused(`${start}echo bye # TODO wave\n`, /TODO wave/);
  refused(start.replace("wave", "wave twice"), /TODO wave twice/);
  put("src/greet.sh", start);
  put(".bakery/old-problems.json", read(".bakery/old-problems.json").replace("wave", "wave twice"));
  assert.match(bakery("check").text, /old-problems\.json[\s\S]*changed without approval/);
});

test("app check: no pull request until Claude used this version, and Claude cannot run the setup", async () => {
  await person([question, enter], [recipes, enter]);
  const pullRequest = "gh pr create --fill";
  assert.ok(bakery("check", "--pr").passed);
  assert.match(before(pullRequest), /Nobody used the app on this version/);
  assert.match(bakery("facts").text, /Used like a person would: NO/);
  assert.ok(bakery("used", "said hello, it answered").passed);
  assert.equal(before(pullRequest), "");
  assert.match(bakery("facts").text, /Used like a person would: said hello, it answered/);
  put("src/greet.sh", "echo hello\n");
  assert.match(before(pullRequest), /Nobody used the app/);
  assert.match(before("bakery setup"), /deny/);
});
