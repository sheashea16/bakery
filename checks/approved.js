import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { allFiles, filesUnder, hashFile, hashText, oldProblemsFile, readJson, recordFile, settingsFile } from "./project.js";

export const groups = ["plan", "tests", "rules"];
const ruleFiles = [".bakery/examples", ".bakery/checks", oldProblemsFile];

function readRecord(root) {
  const file = path.join(root, recordFile);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

function writeRecord(root, record) {
  writeFileSync(path.join(root, recordFile), `${JSON.stringify(record, null, 2)}\n`);
}

function snapshot(root, config, group, all) {
  const under = (place) => filesUnder(root, place, all);
  if (group === "rules") return { ...hashAll(root, [settingsFile, ...ruleFiles.flatMap(under)]), ...hashLocked(root, config.locked, under) };
  return hashAll(root, group === "plan" ? under(".bakery/plans") : config.tests.flatMap(under));
}

function hashAll(root, files) {
  return Object.fromEntries(files.map((file) => [file, hashFile(path.join(root, file))]));
}

function hashLocked(root, locked, under) {
  return Object.fromEntries(
    locked.flatMap((entry) => {
      const [file, key] = entry.split("#");
      const full = path.join(root, file);
      if (!existsSync(full)) return [[entry, "missing"]];
      if (key) return [[entry, hashText(JSON.stringify(readJson(root, file)[key] ?? null))]];
      return Object.entries(hashAll(root, under(file)));
    }),
  );
}

export function approve(root, config, group) {
  if (config.broken) throw new Error(config.broken);
  const record = { ...readRecord(root), [group]: snapshot(root, config, group, allFiles(root)) };
  writeRecord(root, record);
  return Object.keys(record[group]).length;
}

export function approveTests(root, files) {
  const record = readRecord(root);
  writeRecord(root, { ...record, tests: { ...record.tests, ...hashAll(root, files) } });
}

const explain = {
  plan: { noun: "plan", why: "Once there is a plan, everything else is measured against it.", fix: 'Show the plan to the person. They approve it by typing "approve plan".' },
  tests: { noun: "test", why: "The code writer does not get to change the tests it has to pass.", fix: 'Put the test back. If the test is wrong, say so with "bakery ask" and let the person or the test writer decide.' },
  rules: { noun: "rule or setting", why: "Loosening a rule is not a way to pass it.", fix: 'Show the person what changed and why. They approve it by typing "approve rules".' },
};

export function checkApproved(root, config, all) {
  const record = readRecord(root);
  return groups.flatMap((group) => {
    const approved = record[group] ?? {};
    const now = snapshot(root, config, group, all);
    const howChanged = (file) => (!now[file] || now[file] === "missing" ? "deleted" : approved[file] ? "changed" : "added");
    const changed = [...new Set([...Object.keys(approved), ...Object.keys(now)])].filter((file) => approved[file] !== now[file]);
    const { noun, why, fix } = explain[group];
    return ["added", "changed", "deleted"]
      .map((how) => ({ how, files: changed.filter((file) => howChanged(file) === how) }))
      .filter(({ files }) => files.length)
      .map(({ how, files }) => ({ where: files.join("\n"), what: `This ${noun} was ${how} without approval.`, why, fix }));
  });
}
