import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { filesUnder, hashFile } from "./project.js";

const recordFile = ".bakery/approved.json";
export const groups = ["plan", "tests", "rules"];

function filesIn(root, config, group) {
  if (group === "plan") return filesUnder(root, ".bakery/plans");
  if (group === "tests") return config.tests.flatMap((folder) => filesUnder(root, folder));
  return [".bakery/bakery.json", ...filesUnder(root, ".bakery/rules"), ...filesUnder(root, ".bakery/rule-examples")];
}

function readRecord(root) {
  const file = path.join(root, recordFile);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

function snapshot(root, config, group) {
  return Object.fromEntries(filesIn(root, config, group).map((file) => [file, hashFile(path.join(root, file))]));
}

export function approve(root, config, group) {
  const record = { ...readRecord(root), [group]: snapshot(root, config, group) };
  writeFileSync(path.join(root, recordFile), `${JSON.stringify(record, null, 2)}\n`);
  return Object.keys(record[group]).length;
}

export function changedSinceApproval(root, config, group) {
  const approved = readRecord(root)[group] ?? {};
  const now = snapshot(root, config, group);
  return [...new Set([...Object.keys(approved), ...Object.keys(now)])]
    .filter((file) => approved[file] !== now[file])
    .map((file) => ({ file, how: !now[file] ? "deleted" : approved[file] ? "changed" : "added" }));
}

export function approveTests(root, files) {
  const record = readRecord(root);
  record.tests = { ...record.tests, ...Object.fromEntries(files.map((file) => [file, hashFile(path.join(root, file))])) };
  writeFileSync(path.join(root, recordFile), `${JSON.stringify(record, null, 2)}\n`);
}

const reasons = {
  plan: ["The plan is what everything else is measured against.", 'Show the plan to the person. They approve it by typing "approve plan".'],
  tests: ["The code writer does not get to change the tests it has to pass.", 'Put the test back. If the test is wrong, say so with "bakery ask" and let the person or the test writer decide.'],
  rules: ["Loosening a rule is not a way to pass it.", 'Show the person what changed and why. They approve it by typing "approve rules".'],
};

export function checkApproved(root, config) {
  return groups.flatMap((group) =>
    changedSinceApproval(root, config, group).map(({ file, how }) => ({
      where: file,
      what: `This ${group === "rules" ? "rule or setting" : group === "tests" ? "test" : "plan"} was ${how} without approval.`,
      why: reasons[group][0],
      fix: reasons[group][1],
    })),
  );
}
