import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const bakeryHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const settingsFile = ".bakery/bakery.json";
export const mapFile = ".bakery/map.md";
export const recordFile = ".bakery/approved.json";
export const oldProblemsFile = ".bakery/old-problems.json";

export function git(root, args, env = {}) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, ...env } });
  return result.status === 0 ? result.stdout.trimEnd() : null;
}

export function findRoot(start = process.cwd()) {
  if (!existsSync(start)) return null;
  const folder = realpathSync(start);
  if (existsSync(path.join(folder, ".git"))) return folder;
  return folder === path.dirname(folder) ? null : findRoot(path.dirname(folder));
}

export function readJson(root, name) {
  try {
    return JSON.parse(readFileSync(path.join(root, name), "utf8"));
  } catch (error) {
    throw new Error(`${name} cannot be read: ${error.message}`);
  }
}

// Settings that are gone or cannot be read come back as "broken", so a typo does not switch the checks off.
export function readConfig(root) {
  if (![settingsFile, recordFile].some((file) => existsSync(path.join(root, file)))) return null;
  const defaults = { base: "main", checks: {}, tests: [], heldBack: null, locked: [], imports: null, skipMarks: [], outside: {}, steps: null, app: null };
  try {
    return { ...defaults, ...readJson(root, settingsFile) };
  } catch (error) {
    return { ...defaults, broken: error.message };
  }
}

const lines = (text) => (text ? text.split("\0").filter(Boolean) : []);
const isOurs = (file) => file.startsWith(".bakery/");

// Every file that git does not ignore. Asking git is slow, so a check asks once and passes the answer on.
export function allFiles(root) {
  const files = lines(git(root, ["ls-files", "-coz", "--exclude-standard"]));
  return [...new Set(files)].filter((file) => existsSync(path.join(root, file))).sort();
}

export function projectFiles(root, all = allFiles(root)) {
  return all.filter((file) => !isOurs(file));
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

export function filesUnder(root, place, all = allFiles(root)) {
  const folder = path.posix.normalize(place).replace(/\/$/, "");
  return folder === "." ? all : all.filter((file) => isUnder(file, folder));
}

export function isUnder(file, folder) {
  return file === folder || file.startsWith(`${folder}/`);
}

export function fingerprint(root) {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-index-"));
  const index = path.join(room, "index");
  const usual = path.join(root, ".git/index");
  const current = existsSync(usual) ? usual : path.resolve(root, git(root, ["rev-parse", "--git-path", "index"]));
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

export function startShell(root, command) {
  return new Promise((resolve) => {
    const child = spawn("bash", ["-c", command], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    const said = [[], []];
    child.stdout.on("data", (part) => said[0].push(part));
    child.stderr.on("data", (part) => said[1].push(part));
    child.on("error", ({ message }) => resolve({ ok: false, status: null, output: message }));
    child.on("close", (status) => resolve({ ok: status === 0, status, output: Buffer.concat(said.flat()).toString() }));
  });
}
