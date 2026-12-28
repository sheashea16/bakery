import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const bakeryHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const settingsFile = ".bakery/bakery.json";
export const mapFile = ".bakery/map.md";
export const oldProblemsFile = ".bakery/old-problems.json";

export function git(root, args, env = {}) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, ...env } });
  return result.status === 0 ? result.stdout.trimEnd() : null;
}

export function findRoot(start = process.cwd()) {
  return git(start, ["rev-parse", "--show-toplevel"]);
}

export function readConfig(root) {
  const file = path.join(root, settingsFile);
  if (!existsSync(file)) return null;
  const defaults = { base: "main", checks: {}, tests: [], heldBack: null, locked: [], imports: null, skipMarks: [], outside: {}, steps: null, app: null };
  return { ...defaults, ...JSON.parse(readFileSync(file, "utf8")) };
}

const lines = (text) => (text ? text.split("\0").filter(Boolean) : []);
const isOurs = (file) => file.startsWith(".bakery/");

export function projectFiles(root) {
  return lines(git(root, ["ls-files", "-coz", "--exclude-standard"])).filter((file) => !isOurs(file) && existsSync(path.join(root, file)));
}

export function changedFiles(root, base) {
  const start = git(root, ["merge-base", "HEAD", `origin/${base}`]) ?? git(root, ["merge-base", "HEAD", base]);
  const changed = start ? lines(git(root, ["diff", "--name-only", "-z", start])) : projectFiles(root);
  return [...new Set([...changed, ...lines(git(root, ["ls-files", "-oz", "--exclude-standard"]))])];
}

export function hashText(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

export function hashFile(file) {
  return hashText(readFileSync(file));
}

export function filesUnder(root, place) {
  const files = lines(git(root, ["ls-files", "-coz", "--exclude-standard", "--", `:(literal)${place}`]));
  return [...new Set(files)].filter((file) => existsSync(path.join(root, file))).sort();
}

export function isUnder(file, folder) {
  return file === folder || file.startsWith(`${folder}/`);
}

export function fingerprint(root) {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-index-"));
  const index = path.join(room, "index");
  const current = path.resolve(root, git(root, ["rev-parse", "--git-path", "index"]));
  if (existsSync(current)) {
    copyFileSync(current, index);
    // Git skips files older than its index, so a copy that looks newer would hide an edit made in the same second.
    const saved = Math.floor(statSync(current).mtimeMs / 1000);
    utimesSync(index, saved, saved);
  }
  git(root, ["add", "-A"], { GIT_INDEX_FILE: index });
  const tree = git(root, ["write-tree"], { GIT_INDEX_FILE: index });
  rmSync(room, { recursive: true });
  return tree;
}

export function stateFile(root, name) {
  const folder = path.join(root, ".bakery/.state");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, ".gitignore"), "*\n");
  return path.join(folder, name);
}

export function readState(root, name) {
  const file = stateFile(root, name);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

export function writeState(root, name, text) {
  writeFileSync(stateFile(root, name), text);
}

export function clearState(root, ...names) {
  for (const name of names) rmSync(stateFile(root, name), { force: true });
}

export function runShell(root, command, options = {}) {
  const result = spawnSync("bash", ["-c", command], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, ...options });
  const answer = result.stdout ?? "";
  return { ok: result.status === 0, status: result.status, answer, output: `${answer}${result.stderr ?? ""}` };
}
