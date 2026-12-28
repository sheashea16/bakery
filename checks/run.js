import { checkApproved } from "./approved.js";
import { checkFolders } from "./folders.js";
import { checkImports } from "./imports.js";
import { changedFiles, readConfig, runShell } from "./project.js";
import { checkRules, notRead } from "./rules.js";

const tail = (text, count) => text.trimEnd().split("\n").slice(-count).join("\n");

export function quickCheck(root, files) {
  const config = readConfig(root);
  return [...checkFolders(files, config), ...checkRules(root, files)];
}

export function fullCheck(root) {
  const config = readConfig(root);
  const files = changedFiles(root, config.base);
  const found = checkRules(root, files);
  const results = [
    { name: "Files are where they belong", problems: checkFolders(files, config) },
    { name: "Folders only use what they may", problems: checkImports(root, files, config) },
    { name: "No shortcuts", problems: found.filter((hit) => !hit.warning) },
    { name: "Plan, tests and rules are the approved ones", problems: checkApproved(root, config) },
  ];
  if (results.every((result) => !result.problems.length)) {
    for (const [name, command] of Object.entries(config.commands)) results.push(runCommand(root, name, command, config.heldBack?.folder));
    if (config.heldBack) results.push(runHeldBack(root, config.heldBack));
  }
  return {
    ok: results.every((result) => !result.problems.length),
    results,
    warnings: found.filter((hit) => hit.warning),
    files,
    notRead: notRead(files),
  };
}

function runCommand(root, name, command, heldBackFolder) {
  const { ok, output } = runShell(root, command);
  if (heldBackFolder && output.includes(heldBackFolder)) return { name: `Project check: ${name}`, problems: [showsHeldBack(command, heldBackFolder)] };
  const problem = { where: command, what: "This failed.", why: "", fix: "Fix the cause, not the message.", output: tail(output, 60) };
  return { name: `Project check: ${name}`, problems: ok ? [] : [problem] };
}

const showsHeldBack = (command, folder) => ({
  where: command,
  what: `This also reaches ${folder}, so its output is hidden.`,
  why: "Whatever it prints about those tests would give them away.",
  fix: `Make the command leave out ${folder}. The bakery runs those tests by itself.`,
});

function runHeldBack(root, heldBack) {
  const { ok, output } = runShell(root, heldBack.run, { env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } });
  const names = [...new Set(output.split("\n").filter((line) => /^\s*(FAIL|FAILED|×|✗|✕|✘)\s/.test(line)).map((line) => line.trim()))];
  const problem = {
    where: heldBack.folder,
    what: "A test you cannot see failed.",
    why: "These catch code that only works for the examples in the visible tests.",
    fix: "Read the request again and make the code do what it says for every input.",
    output: names.join("\n") || "No test names could be read from the output.",
  };
  return { name: "Held-back tests", problems: ok ? [] : [problem] };
}

export function describeProblems(problems) {
  return problems
    .map(({ where, what, why, fix, output }) =>
      [`${where}`, `  What: ${what}`, why && `  Why:  ${why}`, fix && `  Fix:  ${fix}`, output && indent(output)].filter(Boolean).join("\n"),
    )
    .join("\n\n");
}

const indent = (text) => text.split("\n").map((line) => `    ${line}`).join("\n");
