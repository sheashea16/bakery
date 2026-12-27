import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bakeryHome, capture, personalHome, stateFolder, tool } from "./project.js";
import { spawnSync } from "node:child_process";

const readable = /\.(ts|tsx|js|jsx|mjs|cjs|py)$/;

function ruleFolders(root) {
  const candidates = [path.join(bakeryHome, "rules"), path.join(personalHome, "rules")];
  if (root) candidates.push(path.join(root, ".bakery/rules"));
  return candidates.filter((folder) => existsSync(folder) && readdirSync(folder).some((file) => file.endsWith(".yml")));
}

function writeSettings(root, stateIn) {
  const folders = ruleFolders(root);
  const file = path.join(stateIn, "sgconfig.yml");
  const settings = {
    ruleDirs: folders.map((folder) => path.relative(stateIn, folder)),
    testConfigs: folders
      .map((folder) => path.join(folder, "../rule-examples"))
      .filter(existsSync)
      .map((folder) => ({ testDir: path.relative(stateIn, folder) })),
    languageGlobs: { tsx: ["*.ts", "*.tsx", "*.js", "*.jsx", "*.mjs", "*.cjs"] },
  };
  writeFileSync(file, JSON.stringify(settings));
  return file;
}

export function checkRules(root, files) {
  const inspected = files.filter((file) => readable.test(file) && !file.startsWith(".bakery/"));
  if (!inspected.length) return [];
  const settings = writeSettings(root, stateFolder(root));
  const found = JSON.parse(capture(tool("ast-grep"), ["scan", "--config", settings, "--json=compact", ...inspected], root) || "[]");
  return found.map((hit) => ({
    where: `${hit.file}:${hit.range.start.line + 1}`,
    rule: hit.ruleId,
    warning: hit.severity !== "error",
    what: hit.message,
    ...splitNote(hit.note),
  }));
}

function splitNote(note = "") {
  const part = (label) => note?.match(new RegExp(`^${label}: (.*)$`, "m"))?.[1] ?? "";
  return { why: part("Why"), fix: part("Fix") };
}

export function notRead(files) {
  const counts = {};
  for (const file of files) {
    if (file.startsWith(".bakery/") || readable.test(file)) continue;
    const kind = path.extname(file) || path.basename(file);
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return counts;
}

export function testRules(root, stateIn) {
  const settings = writeSettings(root, stateIn);
  const result = spawnSync(tool("ast-grep"), ["test", "--config", settings, "--skip-snapshot-tests"], { encoding: "utf8" });
  const withoutExamples = ruleFolders(root).flatMap((folder) =>
    readdirSync(folder)
      .filter((file) => file.endsWith(".yml") && !existsSync(path.join(folder, "../rule-examples", file)))
      .map((file) => path.join(folder, file)),
  );
  return { ok: result.status === 0 && !withoutExamples.length, output: result.stdout + result.stderr, withoutExamples };
}
