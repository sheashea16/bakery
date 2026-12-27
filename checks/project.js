import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const bakeryHome = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const personalHome = process.env.BAKERY_PERSONAL ?? path.join(homedir(), ".bakery");

export function git(root, ...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
  return result.status === 0 ? result.stdout.trimEnd() : null;
}

export function findRoot(start = process.cwd()) {
  return git(start, "rev-parse", "--show-toplevel");
}

export function readConfig(root) {
  const file = path.join(root, ".bakery/bakery.json");
  if (!existsSync(file)) return null;
  return {
    base: "main",
    mainFolderFiles: [],
    folders: {},
    commands: {},
    tests: [],
    heldBack: null,
    outside: {},
    pictures: null,
    pr: ["pictures", "map", "checks", "skips", "rules"],
    ...JSON.parse(readFileSync(file, "utf8")),
  };
}

const lines = (text) => (text ? text.split("\n").filter(Boolean) : []);

export function allFiles(root) {
  return lines(git(root, "ls-files", "-co", "--exclude-standard")).filter((file) => existsSync(path.join(root, file)));
}

export function mergeBase(root, base) {
  return git(root, "merge-base", "HEAD", `origin/${base}`) ?? git(root, "merge-base", "HEAD", base);
}

export function changedFiles(root, base) {
  const start = mergeBase(root, base);
  const untracked = lines(git(root, "ls-files", "-o", "--exclude-standard"));
  const changed = start ? lines(git(root, "diff", "--name-only", start)) : [];
  const files = [...new Set([...changed, ...untracked])].filter((file) => existsSync(path.join(root, file)));
  return start && (changed.length || untracked.length) ? files : allFiles(root);
}

export function hashFile(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 16);
}

export function filesUnder(root, folder) {
  const start = path.join(root, folder);
  if (!existsSync(start)) return [];
  if (lstatSync(start).isFile()) return [folder];
  return readdirSync(start, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .sort();
}

export function isUnder(file, folder) {
  return file === folder || file.startsWith(`${folder}/`);
}

export function fingerprint(root) {
  const hash = createHash("sha256").update(git(root, "rev-parse", "HEAD") ?? "none");
  for (const file of lines(git(root, "ls-files", "-mo", "--exclude-standard"))) {
    const full = path.join(root, file);
    hash.update(file).update(existsSync(full) && lstatSync(full).isFile() ? hashFile(full) : "gone");
  }
  hash.update(git(root, "diff", "--cached", "--raw") ?? "");
  return hash.digest("hex");
}

export function stateFolder(root) {
  const folder = path.join(root, ".bakery/.state");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, ".gitignore"), "*\n");
  return folder;
}

export function runShell(root, command, options = {}) {
  const result = spawnSync("bash", ["-c", command], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, ...options });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

export function tool(name) {
  const platform = `${process.platform}-${process.arch}`;
  const direct = {
    "ast-grep": [`@ast-grep/cli-${platform}/ast-grep`, `@ast-grep/cli-${platform}-gnu/ast-grep`, `@ast-grep/cli-${platform}-msvc/ast-grep.exe`],
    depcruise: ["dependency-cruiser/bin/dependency-cruiser.mjs"],
  }[name];
  const found = direct.map((file) => path.join(bakeryHome, "node_modules", file)).find(existsSync);
  if (!found) throw new Error(`The bakery's own tools are missing. Run: npm ci --prefix ${bakeryHome}`);
  return found;
}

export function capture(command, args, cwd) {
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    if (error.stdout) return error.stdout;
    throw new Error(error.stderr || error.message);
  }
}
