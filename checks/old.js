import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oldProblemsFile, runShell } from "./project.js";

export function readOld(root) {
  const file = path.join(root, oldProblemsFile);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

// A problem is known by its file, its message and the line of code itself, so it stays the same one when lines above it move.
export function problemLines(root, output) {
  return output.split("\n").flatMap((line) => {
    const [, place, number, message] = line.match(/^(.+?):(\d+)(?::\d+)?:?\s*(.*)$/) ?? [];
    if (!place) return [];
    const file = path.relative(root, path.resolve(root, place));
    if (file.startsWith("..") || !existsSync(path.join(root, file))) return [];
    const code = readFileSync(path.join(root, file), "utf8").split("\n")[number - 1] ?? "";
    return [{ line, file, id: `${file}: ${message.replace(/\d+/g, "#")} | ${code.trim()}` }];
  });
}

export function newProblems(root, name, { status, output }) {
  const old = readOld(root)[name];
  const found = problemLines(root, output);
  if (!old || !found.length || old.status !== status) return null;
  const left = [...old.problems];
  return found.filter(({ id }) => {
    const index = left.indexOf(id);
    if (index >= 0) left.splice(index, 1);
    return index < 0;
  });
}

export function recordOld(root, name, command) {
  const { ok, status, output } = runShell(root, command);
  const found = problemLines(root, output);
  if (!ok && found.length) {
    const record = { ...readOld(root), [name]: { status, problems: found.map(({ id }) => id).sort() } };
    writeFileSync(path.join(root, oldProblemsFile), `${JSON.stringify(record, null, 2)}\n`);
  }
  return { ok, output, found };
}

export function countOld(root) {
  return Object.values(readOld(root)).reduce((sum, { problems }) => sum + problems.length, 0);
}
