import { writeFileSync } from "node:fs";
import path from "node:path";
import { capture, stateFolder, tool } from "./project.js";

const code = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const inside = (folder) => (folder.endsWith("/**") ? `^${escape(folder.slice(0, -2))}` : `^${escape(folder)}/[^/]+$`);

export function checkImports(root, files, config) {
  const folders = Object.keys(config.folders);
  const limited = folders.filter((folder) => config.folders[folder].mayUse);
  const inspected = files.filter((file) => code.test(file) && file.includes("/") && !file.startsWith(".bakery/"));
  if (!limited.length || !inspected.length) return [];

  const settings = {
    forbidden: [
      ...limited.map((folder) => ({
        name: folder,
        severity: "error",
        from: { path: inside(folder) },
        to: { path: folders.map(inside), pathNot: [folder, ...config.folders[folder].mayUse].map(inside) },
      })),
      { name: "circle", severity: "error", from: {}, to: { circular: true } },
    ],
    options: { doNotFollow: { path: "node_modules" }, tsPreCompilationDeps: true },
  };
  const settingsFile = path.join(stateFolder(root), "imports.json");
  writeFileSync(settingsFile, JSON.stringify(settings));
  const report = JSON.parse(
    capture(process.execPath, [tool("depcruise"), "--config", settingsFile, "--output-type", "json", ...inspected], root),
  );
  return report.summary.violations.map(({ from, to, rule }) =>
    rule.name === "circle"
      ? {
          where: from,
          what: `This file and ${to} need each other.`,
          why: "Files that go round in a circle cannot be understood or changed one at a time.",
          fix: "Move the part they share into the one that is used, so the arrow points one way.",
        }
      : {
          where: from,
          what: `${rule.name}/ is not allowed to use ${path.posix.dirname(to)}/ (it uses ${to}).`,
          why: "The folder list says which folders may use which.",
          fix: `Allowed here: ${config.folders[rule.name].mayUse.join(", ") || "nothing outside its own folder"}. Pass the value in, or move the code to the folder it belongs to.`,
        },
  );
}
