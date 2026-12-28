import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { approve, approveTests } from "../checks/approved.js";
import { findRoot, fingerprint, isUnder, readConfig, stateFolder } from "../checks/project.js";
import { describeProblems, fullCheck, quickCheck } from "../checks/run.js";

const moment = process.argv[2];
const event = JSON.parse(readFileSync(0, "utf8"));
const root = findRoot(event.cwd);
const config = root && readConfig(root);
if (!config) process.exit(0);

const helper = event.agent_type?.split(":").pop();
const state = (name) => path.join(stateFolder(root), name);
const answer = (output) => console.log(JSON.stringify(output));

function insideProject(file) {
  const full = path.resolve(event.cwd, file);
  const parent = path.dirname(full);
  return path.relative(root, existsSync(parent) ? path.join(realpathSync(parent), path.basename(full)) : full);
}

function whyNot() {
  const { tool_name: tool, tool_input: input } = event;
  const heldBack = config.heldBack?.folder;
  if (tool === "Bash") {
    if (/\bbakery['"]?\s+(approve|keep)\b/.test(input.command)) return "Only the person can approve this. Show them what you want approved and ask.";
    if (input.command.includes("approved.json")) return "Only the bakery writes the record of what was approved.";
    if (heldBack && helper !== "auditor" && input.command.includes(heldBack)) return "Those tests are held back, so that the code cannot be shaped around them.";
    return null;
  }
  const target = insideProject(input.file_path ?? input.notebook_path ?? input.path ?? ".");
  const writing = ["Edit", "Write", "NotebookEdit"].includes(tool);
  const isTest = config.tests.some((folder) => isUnder(target, folder));
  if (writing && target === ".bakery/approved.json") return "Only the bakery writes the record of what was approved.";
  if (writing && target === requestFile) return "This is what the person asked for, in their own words. Nobody else writes it.";
  if (helper === "test-writer") {
    const mayRead = isTest || [requestFile, ".bakery/bakery.json"].includes(target) || isUnder(target, ".bakery/plans") || config.mainFolderFiles.includes(target);
    if (writing ? !isTest : !mayRead) return `The test writer works from the request, and the plan if there is one. It may read those, the project settings and the tests, and write in ${config.tests.join(", ")}.`;
    return null;
  }
  if (helper === "auditor") return writing && !isTest ? "The auditor may only add tests that show a problem." : null;
  if (writing && isTest) return 'The code writer does not write the tests. Use the test-writer agent, or "bakery ask" if a test is wrong.';
  const searchesHeldBack = heldBack && !writing && (isUnder(target, heldBack) || (tool === "Grep" && isUnder(heldBack, target || heldBack)));
  if (searchesHeldBack) return "Those tests are held back, so that the code cannot be shaped around them. Search a narrower folder.";
  return null;
}

const requestFile = ".bakery/.state/request.md";

function keepRequest(words) {
  const isNew = /^\s*\/?(bakery:)?bake\b/i.test(words) || existsSync(state("request-done")) || !existsSync(state("request.md"));
  const earlier = isNew ? "" : `${readFileSync(state("request.md"), "utf8")}\n`;
  writeFileSync(state("request.md"), `${earlier}${words}\n`);
  rmSync(state("request-done"), { force: true });
}

const moments = {
  message() {
    const approved = event.prompt.match(/^\s*approve (plan|tests|rules)\b/i)?.[1].toLowerCase();
    if (approved) console.log(`The person approved the ${approved}: ${approve(root, config, approved)} file(s) recorded.`);
    else keepRequest(event.prompt);
    writeFileSync(state("turn-start"), fingerprint(root));
  },

  before() {
    const reason = whyNot();
    if (reason) answer({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } });
  },

  after() {
    const file = insideProject(event.tool_input.file_path);
    if (file.startsWith("..") || !existsSync(path.join(root, file))) return;
    if (["test-writer", "auditor"].includes(helper) && config.tests.some((folder) => isUnder(file, folder))) approveTests(root, [file]);
    const problems = quickCheck(root, [file]);
    const blocking = problems.filter((problem) => !problem.warning);
    const text = `The bakery found a problem in what you just wrote.\n\n${describeProblems(problems)}`;
    if (blocking.length) answer({ decision: "block", reason: text });
    else if (problems.length) answer({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `Only a warning. ${text}` } });
  },

  finish() {
    const now = fingerprint(root);
    const saved = (name) => (existsSync(state(name)) ? readFileSync(state(name), "utf8") : null);
    if (now === saved("passed")) writeFileSync(state("request-done"), "");
    if (now === saved("turn-start") || now === saved("passed")) return;
    const question = saved("question");
    if (question) {
      rmSync(state("question"));
      answer({ systemMessage: `Not finished. Claude is asking: ${question}` });
      return;
    }
    const report = fullCheck(root);
    if (report.ok) {
      writeFileSync(state("passed"), now);
      writeFileSync(state("request-done"), "");
    } else
      answer({
        decision: "block",
        reason: `Not finished yet. These have to pass first:\n\n${describeProblems(report.results.flatMap((result) => result.problems))}\n\nIf you need the person, run: bakery ask "<your question>"`,
      });
  },
};

moments[moment]();
