import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { filesUnder, git, mergeBase, stateFolder } from "./project.js";

export function writePr(root, config, report) {
  const sections = {
    pictures: () => pictures(root, config),
    map: () => map(config, report.files),
    checks: () => checks(report),
    skips: () => skips(root, report.files),
    rules: () => ruleChanges(root, config),
  };
  const unknown = config.pr.filter((name) => !sections[name]);
  if (unknown.length) throw new Error(`Unknown part of the pull request: ${unknown.join(", ")}`);
  const body = config.pr.map((name) => sections[name]()).filter(Boolean).join("\n\n");
  const file = path.join(stateFolder(root), "pr.md");
  writeFileSync(file, `${body}\n`);
  return file;
}

function pictures(root, config) {
  if (!config.pictures) return "";
  const branch = git(root, "branch", "--show-current");
  const address = (git(root, "remote", "get-url", "origin") ?? "").replace(/\.git$/, "").replace(/^git@github.com:/, "https://github.com/");
  const cells = filesUnder(root, config.pictures)
    .filter((file) => /\.(png|jpe?g|gif|webp)$/.test(file))
    .map((file) => {
      const link = address.includes("github.com") ? `${address}/blob/${branch}/${file}?raw=true` : file;
      return { title: path.parse(file).name.replace(/^\d+-/, "").replaceAll("-", " "), image: `<img src="${link}" width="260">` };
    });
  if (!cells.length) return "";
  const rows = [];
  for (let start = 0; start < cells.length; start += 3) rows.push(cells.slice(start, start + 3));
  const table = rows.map((row) => `<tr>${row.map((cell) => `<td align="center">${cell.image}<br>${cell.title}</td>`).join("")}</tr>`);
  return `## What it looks like\n\n<table>${table.join("")}</table>`;
}

function map(config, files) {
  const names = Object.keys(config.folders).filter((name) => config.folders[name].mayUse);
  if (!names.length) return "";
  const id = (name) => `f${Object.keys(config.folders).indexOf(name)}`;
  const touched = names.filter((name) => files.some((file) => path.posix.dirname(file) === name));
  const lines = [
    "graph LR",
    ...names.map((name) => `  ${id(name)}["${name}<br>${config.folders[name].what ?? ""}"]`),
    ...names.flatMap((name) => config.folders[name].mayUse.map((other) => `  ${id(name)} --> ${id(other)}`)),
    ...touched.map((name) => `  style ${id(name)} fill:#ffe3a3,stroke:#b7791f,color:#222`),
  ];
  return `## Where it changed\n\n\`\`\`mermaid\n${lines.join("\n")}\n\`\`\`\n\nYellow folders changed. Arrows show what may use what.`;
}

function checks(report) {
  return `## What was checked\n\n${report.results.map(({ name }) => `- ✅ ${name}`).join("\n")}`;
}

function skips(root, files) {
  const found = files
    .filter((file) => !file.startsWith(".bakery/") && existsSync(path.join(root, file)))
    .flatMap((file) =>
      readFileSync(path.join(root, file), "utf8")
        .split("\n")
        .flatMap((line, index) => (line.includes("ast-grep-ignore") ? [`- \`${file}:${index + 1}\` ${line.trim()}`] : [])),
    );
  return found.length ? `## ⚠️ Rules skipped\n\n${found.join("\n")}` : "";
}

function ruleChanges(root, config) {
  const start = mergeBase(root, config.base);
  if (!start) return "";
  const changed = git(root, "diff", "--name-status", start, "--", ".bakery/bakery.json", ".bakery/rules");
  return changed ? `## ⚠️ Rules or settings changed\n\n\`\`\`\n${changed}\n\`\`\`` : "";
}
