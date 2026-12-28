import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { checkApproved } from "./approved.js";
import { checkMap, checkPlace, ownerOf, readMap } from "./map.js";
import { newProblems } from "./old.js";
import { allFiles, changedFiles, filesUnder, fingerprint, readConfig, readState, runShell, settingsFile, startShell, writeState } from "./project.js";

const tail = (text, count) => text.trimEnd().split("\n").slice(-count).join("\n");
const details = (check) => (typeof check === "string" ? { run: check } : check);
const quote = (file) => `'${file.replaceAll("'", "'\\''")}'`;

export function checkOneFile(root, file) {
  const { checks, broken } = readConfig(root);
  if (broken && file === settingsFile) return [cannotCheck(broken)];
  const own = Object.entries(checks).flatMap(([name, check]) => {
    const { one, kinds = [] } = details(check);
    if (!one || !kinds.includes(path.extname(file))) return [];
    const command = one.replaceAll("{}", quote(file));
    return judge(root, name, command, runShell(root, command)).problems;
  });
  return [...checkPlace(root, [file]), ...own];
}

const cannotCheck = (reason) => ({ where: "the bakery", what: `It cannot check this project. ${reason}`, why: "Nothing counts as passed until it can.", fix: "Repair the file, or put it back the way it was." });

export async function fullCheck(root, options) {
  try {
    return await runChecks(root, readConfig(root), options);
  } catch ({ message }) {
    return { ok: false, results: [{ name: "The bakery can check this project", problems: [cannotCheck(message)] }], skipped: [] };
  }
}

async function runChecks(root, config, { forPr = false } = {}) {
  if (config.broken) throw new Error(config.broken);
  const all = allFiles(root);
  const results = [
    { name: "The map matches the project", problems: checkMap(root, config, all) },
    { name: "Nobody changed the tests, rules or plan", problems: checkApproved(root, config, all) },
  ];
  if (!passes(results)) return { ok: false, results, skipped: [] };

  const { quick, slow, skipped } = pickChecks(root, config, forPr);
  const version = fingerprint(root);
  const last = JSON.parse(readState(root, "checked") ?? "{}");
  const passed = last.version === version ? last.passed : [];
  const start = async ({ name, run }) => (passed.includes(name) ? { name, problems: [] } : run());
  results.push(...(await Promise.all(quick.map(start))));
  // The slow ones may change files while they run, like a tool that breaks the code on purpose. So each gets the project to itself.
  for (const check of slow) results.push(await start(check));
  writeState(root, "checked", JSON.stringify({ version, passed: results.filter(({ problems }) => !problems.length).map(({ name }) => name) }));
  return { ok: passes(results), results, skipped };
}

function pickChecks(root, { base, checks, heldBack }, forPr) {
  const all = Object.entries(checks).map(([name, check]) => ({ name, ...details(check) }));
  const touched = all.some(({ touching }) => touching) ? touchedParts(root, base) : null;
  const picked = { quick: [], slow: [], skipped: [] };
  for (const { name, run, when, touching } of all) {
    const check = { name, run: async () => judge(root, name, run, await startShell(root, run), heldBack?.folder) };
    if (when === "pr" && !forPr) picked.skipped.push(`${name}: runs before a pull request`);
    else if (touching && !touching.some((part) => touched.has(part))) picked.skipped.push(`${name}: this change does not touch ${touching.join(" or ")}`);
    else picked[when === "pr" ? "slow" : "quick"].push(check);
  }
  if (heldBack) picked.quick.push({ name: hiddenTests, run: () => runHeldBack(root, heldBack) });
  return picked;
}

function touchedParts(root, base) {
  const features = readMap(root);
  return new Set(changedFiles(root, base).map((file) => ownerOf(features, file)?.name));
}

const hiddenTests = "Hidden tests";
const passes = (results) => results.every(({ problems }) => !problems.length);

function judge(root, name, command, { ok, status, output }, heldBackFolder) {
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

async function runHeldBack(root, { folder, run, show }) {
  const { ok, output } = await startShell(root, run);
  const names = show ? [...new Set(output.split("\n").filter((line) => new RegExp(show).test(line)))] : [];
  const problem = {
    where: folder,
    what: "A test you cannot see failed.",
    why: "These catch code that only works for the examples in the visible tests.",
    fix: "Read the request again and make the code do what it says for every input.",
    output: names.join("\n"),
  };
  return { name: hiddenTests, problems: ok ? [] : [problem] };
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
