import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { checkApproved } from "./approved.js";
import { checkMap, checkPlace, ownerOf, readMap } from "./map.js";
import { newProblems } from "./old.js";
import { changedFiles, filesUnder, readConfig, runShell } from "./project.js";

const tail = (text, count) => text.trimEnd().split("\n").slice(-count).join("\n");
const details = (check) => (typeof check === "string" ? { run: check } : check);
const quote = (file) => `'${file.replaceAll("'", "'\\''")}'`;

export function checkOneFile(root, file) {
  const { checks } = readConfig(root);
  const own = Object.entries(checks).flatMap(([name, check]) => {
    const { one, kinds = [] } = details(check);
    if (!one || !kinds.includes(path.extname(file))) return [];
    return runCommand(root, name, one.replaceAll("{}", quote(file))).problems;
  });
  return [...checkPlace(root, [file]), ...own];
}

export function fullCheck(root, { forPr = false } = {}) {
  const config = readConfig(root);
  const results = [
    { name: "The map matches the project", problems: checkMap(root, config) },
    { name: "Nobody changed the tests, rules or plan", problems: checkApproved(root, config) },
  ];
  const skipped = [];
  if (passes(results)) {
    const features = readMap(root);
    const touched = new Set(changedFiles(root, config.base).map((file) => ownerOf(features, file)?.name));
    for (const [name, check] of Object.entries(config.checks)) {
      const { run, when, touching } = details(check);
      if (when === "pr" && !forPr) skipped.push(`${name}: runs before a pull request`);
      else if (touching && !touching.some((feature) => touched.has(feature))) skipped.push(`${name}: this change does not touch ${touching.join(" or ")}`);
      else results.push(runCommand(root, name, run, config.heldBack?.folder));
    }
    if (config.heldBack) results.push(runHeldBack(root, config.heldBack));
  }
  return { ok: passes(results), results, skipped };
}

const passes = (results) => results.every(({ problems }) => !problems.length);

function runCommand(root, name, command, heldBackFolder) {
  const { ok, status, output } = runShell(root, command);
  if (heldBackFolder && output.includes(heldBackFolder)) return { name, problems: [showsHeldBack(command, heldBackFolder)] };
  const added = ok ? [] : newProblems(root, name, { status, output });
  if (added && !added.length) return { name, problems: [] };
  const shown = added ? added.map(({ line }) => line).join("\n") : output;
  return { name, problems: [{ where: command, what: `"${name}" failed.`, why: "", fix: "Fix the cause, not the message.", output: tail(shown, 60) }] };
}

const showsHeldBack = (command, folder) => ({
  where: command,
  what: `This also reaches ${folder}, so its output is hidden.`,
  why: "Whatever it prints about those tests would give them away.",
  fix: `Make the command leave out ${folder}. The bakery runs those tests by itself.`,
});

function runHeldBack(root, { folder, run, show }) {
  const { ok, output } = runShell(root, run);
  const names = show ? [...new Set(output.split("\n").filter((line) => new RegExp(show).test(line)))] : [];
  const problem = {
    where: folder,
    what: "A test you cannot see failed.",
    why: "These catch code that only works for the examples in the visible tests.",
    fix: "Read the request again and make the code do what it says for every input.",
    output: names.join("\n"),
  };
  return { name: "Hidden tests", problems: ok ? [] : [problem] };
}

export function tryChecks(root) {
  const { checks } = readConfig(root);
  return Object.entries(checks).map(([name, check]) => {
    const { one } = details(check);
    const examples = filesUnder(root, `.bakery/examples/${name}`);
    const kind = (word) => examples.filter((file) => path.basename(file).startsWith(word));
    if (!one || !kind("bad").length || !kind("good").length) return { name, state: "no examples" };
    const passesOn = (file) => runShell(root, one.replaceAll("{}", quote(file))).ok;
    const wrong = [...kind("bad").filter(passesOn), ...kind("good").filter((file) => !passesOn(file))];
    return { name, state: wrong.length ? "wrong" : "works", wrong };
  });
}

export function findSkips(root) {
  const { skipMarks, base } = readConfig(root);
  return changedFiles(root, base)
    .filter((file) => !file.startsWith(".bakery/") && existsSync(path.join(root, file)))
    .flatMap((file) =>
      readFileSync(path.join(root, file), "utf8")
        .split("\n")
        .flatMap((line, index) => (skipMarks.some((mark) => line.includes(mark)) ? [`${file}:${index + 1} ${line.trim()}`] : [])),
    );
}

export function describeProblems(problems) {
  return problems
    .map(({ where, what, why, fix, output }) =>
      [where, `  What: ${what}`, why && `  Why:  ${why}`, fix && `  Fix:  ${fix}`, output && indent(output)].filter(Boolean).join("\n"),
    )
    .join("\n\n");
}

const indent = (text) => text.split("\n").map((line) => `    ${line}`).join("\n");
