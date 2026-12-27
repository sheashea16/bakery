import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { allFiles, git } from "./project.js";

const usualScripts = ["typecheck", "types", "lint", "test", "build"];

export function suggestConfig(root) {
  const files = allFiles(root).filter((file) => !file.startsWith(".bakery/"));
  const folders = [...new Set(files.map((file) => path.posix.dirname(file)))].filter((folder) => folder !== ".").sort();
  const tests = folders.filter((folder) => /(^|\/)(tests?|__tests__|e2e|spec)$/.test(folder));
  return {
    base: (git(root, "symbolic-ref", "--short", "refs/remotes/origin/HEAD") ?? "origin/main").replace("origin/", ""),
    mainFolderFiles: files.filter((file) => !file.includes("/")),
    folders: Object.fromEntries(folders.map((folder) => [folder, { what: "" }])),
    commands: findCommands(root),
    tests,
    heldBack: null,
    outside: {},
    pictures: null,
    pr: ["pictures", "map", "checks", "skips", "rules"],
  };
}

function findCommands(root) {
  const packageFile = path.join(root, "package.json");
  if (existsSync(packageFile)) {
    const scripts = JSON.parse(readFileSync(packageFile, "utf8")).scripts ?? {};
    return Object.fromEntries(usualScripts.filter((name) => scripts[name]).map((name) => [name, `npm run --silent ${name}`]));
  }
  const pythonFile = path.join(root, "pyproject.toml");
  if (!existsSync(pythonFile)) return {};
  const text = readFileSync(pythonFile, "utf8");
  return {
    ...(text.includes("ruff") && { lint: "ruff check ." }),
    ...(text.includes("mypy") && { types: "mypy ." }),
    ...(text.includes("pytest") && { test: "pytest -q" }),
  };
}
