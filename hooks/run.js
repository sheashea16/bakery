import { appendFileSync, existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { approve, approveTests } from "../checks/approved.js";
import { drawMap } from "../checks/map.js";
import { bakeryHome, clearState, findRoot, fingerprint, isUnder, readConfig, readState, writeState } from "../checks/project.js";
import { checkOneFile, describeProblems, fullCheck } from "../checks/run.js";
import { readWords } from "./words.js";

const moment = process.argv[2];
const event = JSON.parse(readFileSync(0, "utf8"));
if (moment === "start") letClaudeRunBakery();
const root = findProject();
const config = root && readConfig(root);
if (!config || process.env.BAKERY_SETUP) process.exit(0);

const requestFile = ".bakery/.state/request.md";
const sameFailureLimit = 3;
const longestMap = 60;
const helper = event.agent_type?.split(":").pop();
const answer = (output) => console.log(JSON.stringify(output));

// Claude's website refuses a plugin with a bin folder, which is what would normally do this.
function letClaudeRunBakery() {
  const folder = path.join(bakeryHome, "oven").replaceAll("'", "'\\''");
  if (process.env.CLAUDE_ENV_FILE) appendFileSync(process.env.CLAUDE_ENV_FILE, `export PATH="$PATH":'${folder}'\n`);
}

// In the cloud, Claude can start in the folder that holds the project instead of inside it.
function findProject() {
  const places = [event.cwd, process.env.CLAUDE_PROJECT_DIR].filter((place) => place && existsSync(place));
  const file = event.tool_input?.file_path ?? event.tool_input?.notebook_path;
  const usesBakery = (place) => place && readConfig(place);
  const around = [file && nearestFolder(path.resolve(event.cwd, file)), ...places].filter(Boolean).map((place) => findRoot(place));
  const below = places.flatMap((place) => readdirSync(place, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(place, entry.name)));
  const inAnotherProject = event.tool_name === "Bash" && findRoot(event.cwd);
  return around.find(usesBakery) ?? (inAnotherProject ? null : below.find(usesBakery));
}

function nearestFolder(file) {
  const parent = path.dirname(file);
  return existsSync(parent) ? parent : nearestFolder(parent);
}

function insideProject(file) {
  const full = path.resolve(event.cwd, file);
  const parent = path.dirname(full);
  return path.relative(root, existsSync(parent) ? path.join(realpathSync(parent), path.basename(full)) : full);
}

function whyNotRun(command) {
  const heldBack = config.heldBack?.folder;
  if (/\bbakery['"]?\s+approve\b/.test(command)) return "Only the person can approve this. Show them what you want approved and ask.";
  if (/\bbakery['"]?\s+setup\b/.test(command)) return "Only the person can run the setup, in their own terminal.";
  if (command.includes("approved.json")) return "Only the bakery writes the record of what was approved.";
  if (heldBack && helper !== "auditor" && command.includes(heldBack)) return "Those tests are held back, so that the code cannot be shaped around them.";
  return opensPullRequest(command) ? whyNoPullRequest() : null;
}

function opensPullRequest(command) {
  if (/\bgh\s+pr\s+create\b/.test(command)) return true;
  const sends = /\bgh\s+api\b/.test(command) && /\/pulls(\s|['"]|$)/.test(command) && /\s-(X\s*POST|f|F)|--(field|raw-field|input)|--method[\s=]+POST/.test(command);
  return sends && !onlyLooks(command);
}

function onlyLooks(command) {
  const quoted = /'[^']*'|"[^"]*"/g;
  if (/\\["'`]|<</.test(command) || command.match(quoted)?.some((text) => /\bgh\s+api\b|GET/.test(text))) return false;
  const calls = command.replace(/\\\n/g, " ").replace(quoted, "quoted").split(/[;&|\n]+/).filter((call) => /\bgh\s+api\b/.test(call));
  return calls.every((call) => /\s(-X\s*|--method[\s=]+)GET\b/.test(call) && !/POST/.test(call));
}

function whyNoPullRequest() {
  const now = fingerprint(root);
  if (config.outside.audit && readState(root, "audited") !== now) return 'This version has not been audited. Run "bakery outside audit" first.';
  if (config.steps?.includes("app") && JSON.parse(readState(root, "used") ?? "{}").version !== now) return 'Nobody used the app on this version. Follow the verify skill, then run: bakery used "<what you tried and what happened>"';
  const checked = readState(root, "pr-check");
  return checked && JSON.parse(checked).version === now ? null : 'This version has not passed every check. Run "bakery check --pr" first.';
}

function whyNotTouch(tool, target) {
  const heldBack = config.heldBack?.folder;
  const writing = ["Edit", "Write", "NotebookEdit"].includes(tool);
  const isTest = config.tests.some((folder) => isUnder(target, folder));
  if (writing && target === ".bakery/approved.json") return "Only the bakery writes the record of what was approved.";
  if (writing && target === requestFile) return "This is what the person asked for, in their own words. Nobody else writes it.";
  if (helper === "test-writer") {
    const open = [requestFile, ".bakery/bakery.json", ".bakery/map.md", ...config.locked.map((entry) => entry.split("#")[0])];
    const mayRead = isTest || open.includes(target) || isUnder(target, ".bakery/plans");
    return (writing ? isTest : mayRead) ? null : `The test writer works from the request, and the plan if there is one. It may read those, the map, the settings and the tests, and write in ${config.tests.join(", ")}.`;
  }
  if (helper === "auditor") return writing && !isTest ? "The auditor may only add tests that show a problem." : null;
  if (writing && isTest) return 'The code writer does not write the tests. Use the test-writer agent, or "bakery ask" if a test is wrong.';
  const searchesHeldBack = heldBack && !writing && (isUnder(target, heldBack) || (tool === "Grep" && isUnder(heldBack, target || heldBack)));
  return searchesHeldBack ? "Those tests are held back, so that the code cannot be shaped around them. Search a narrower folder." : null;
}

function keepRequest(words) {
  const isNew = /^\s*\/?(bakery:)?bake\b/i.test(words) || readState(root, "request-done") !== null || readState(root, "request.md") === null;
  writeState(root, "request.md", `${isNew ? "" : `${readState(root, "request.md")}\n`}${words}\n`);
  clearState(root, "request-done", ...(isNew ? ["audits", "bugs"] : []));
}

function timesFailed(results) {
  const failing = results.filter(({ problems }) => problems.length).map(({ name }) => name).join(", ");
  const last = JSON.parse(readState(root, "failing") ?? '{"times":0}');
  const times = last.failing === failing ? last.times + 1 : 1;
  writeState(root, "failing", JSON.stringify({ failing, times }));
  return { failing, times };
}

function whyNotDone() {
  const now = fingerprint(root);
  const mayStop = ["turn-start", "passed", "waiting"].some((name) => now === readState(root, name));
  if (mayStop || readState(root, "question")) return null;
  const { ok, results } = fullCheck(root);
  if (ok) {
    writeState(root, "passed", now);
    clearState(root, "failing");
    return null;
  }
  const { failing, times } = timesFailed(results);
  const problems = describeProblems(results.flatMap((result) => result.problems));
  if (times < sameFailureLimit) return `Not finished yet. These have to pass first:\n\n${problems}\n\nIf you need the person, run: bakery ask "<your question>"`;
  writeState(root, "question", `the same thing failed ${times} times: ${failing}`);
  clearState(root, "failing");
  return `The same thing has now failed ${times} times. Stop fixing it. Tell the person what fails, what you tried and what you need from them, then end your turn.\n\n${problems}`;
}

// In a project thread the reply itself ends the turn, so "finish" comes too late to keep Claude working.
function whyNotReply(tool, { text, update_type: type, last_message: last }) {
  if (tool.endsWith("post_message") && type === "needs_you") {
    const now = fingerprint(root);
    if (last && now !== readState(root, "turn-start") && now !== readState(root, "passed")) writeState(root, "question", text ?? "");
    return null;
  }
  return tool.endsWith("no_reply_needed") || last || ["result", "ready"].includes(type) ? whyNotDone() : null;
}

function whyNot(tool, input) {
  if (tool === "Bash") return whyNotRun(input.command);
  if (tool.endsWith("create_pull_request")) return whyNoPullRequest();
  if (/__(post_message|no_reply_needed)$/.test(tool)) return whyNotReply(tool, input);
  return whyNotTouch(tool, insideProject(input.file_path ?? input.notebook_path ?? input.path ?? "."));
}

const moments = {
  start() {
    const map = drawMap(root).split("\n");
    const more = map.length > longestMap ? `\n(${map.length - longestMap} more lines, run "bakery map")` : "";
    console.log(`The project map. Read it before opening files, then open only the part you need ("bakery map <part>" shows one).\n\n${map.slice(0, longestMap).join("\n")}${more}`);
  },

  message() {
    const { typed, passedOn } = readWords(event.prompt);
    const approves = (words) => words.match(/^\s*approve (plan|tests|rules)\b/i)?.[1].toLowerCase();
    const before = fingerprint(root);
    for (const group of typed.map(approves).filter(Boolean)) console.log(`The person approved the ${group}: ${approve(root, config, group)} file(s) recorded.`);
    const now = fingerprint(root);
    if (before === readState(root, "turn-start")) writeState(root, "turn-start", now);
    const asked = [...passedOn, ...typed.filter((words) => !approves(words))];
    if (asked.length) keepRequest(asked.join("\n\n"));
    const fromPerson = typed.length + passedOn.length > 0;
    if (fromPerson) clearState(root, "failing", "question", "asked", "waiting");
    else if (now === readState(root, "asked")) writeState(root, "waiting", now);
    // Unfinished work, or a change made without the person, is never a new starting point.
    if (readState(root, "turn-start") === null || (fromPerson && readState(root, "turn-done") !== null)) writeState(root, "turn-start", now);
    clearState(root, "turn-done");
  },

  before() {
    const reason = whyNot(event.tool_name, event.tool_input);
    if (reason) answer({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } });
  },

  after() {
    const file = insideProject(event.tool_input.file_path);
    if (file.startsWith("..") || !existsSync(path.join(root, file))) return;
    if (["test-writer", "auditor"].includes(helper) && config.tests.some((folder) => isUnder(file, folder))) approveTests(root, [file]);
    const problems = checkOneFile(root, file);
    if (problems.length) answer({ decision: "block", reason: `The bakery found a problem in what you just wrote.\n\n${describeProblems(problems)}` });
  },

  finish() {
    const reason = whyNotDone();
    if (reason) return answer({ decision: "block", reason });
    const now = fingerprint(root);
    const passed = now === readState(root, "passed");
    if (passed) {
      writeState(root, "request-done", "");
      writeState(root, "turn-start", now);
    }
    const question = readState(root, "question");
    clearState(root, "question");
    if (passed || now === readState(root, "turn-start")) writeState(root, "turn-done", "");
    else if (question) {
      writeState(root, "asked", now);
      answer({ systemMessage: `Not finished. Claude is asking: ${question}` });
    }
  },
};

moments[moment]();
