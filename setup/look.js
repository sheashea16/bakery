import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { projectFiles } from "../checks/project.js";

const mostForFolders = 8000;
const mostForFirstLines = 12000;
const mostForReadme = 1500;
const largestFile = 200_000;

const folderOf = (file) => path.posix.dirname(file);
const cutTo = (folder, depth) => folder.split("/").slice(0, depth).join("/");

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

function kinds(files) {
  const counts = [...groupBy(files, (file) => path.extname(file) || "no ending")].map(([kind, all]) => [kind, all.length]);
  return counts.sort((a, b) => b[1] - a[1]);
}

function drawFolder({ folder, files, open }) {
  const deeper = !open && files.some((file) => folderOf(file) !== folder);
  if (deeper) return `${folder}/** (${files.length} files: ${kinds(files).slice(0, 4).map(([kind, count]) => `${count} ${kind}`).join(", ")})`;
  const names = files.map((file) => path.posix.basename(file));
  const shown = folder === "." ? names.slice(0, 60) : names.slice(0, 8);
  return `${folder} (${files.length}): ${shown.join(", ")}${names.length > shown.length ? `, and ${names.length - shown.length} more` : ""}`;
}

function openFolder({ folder, files }) {
  const depth = folder === "" ? 1 : folder.split("/").length + 1;
  const own = files.filter((file) => folderOf(file) === (folder || "."));
  const inside = groupBy(files.filter((file) => !own.includes(file)), (file) => cutTo(folderOf(file), depth));
  return [...(own.length ? [{ folder: folder || ".", files: own, open: true }] : []), ...[...inside].map(([name, all]) => ({ folder: name, files: all }))];
}

// Starts with the top folders and opens the biggest one that still fits, until the page is full.
function foldersThatFit(files) {
  let shown = openFolder({ folder: "", files });
  let left = mostForFolders - shown.map(drawFolder).join("\n").length;
  const closed = shown.filter(({ open }) => !open);
  while (closed.length) {
    closed.sort((a, b) => a.files.length - b.files.length);
    const next = closed.pop();
    if (next.files.every((file) => folderOf(file) === next.folder)) continue;
    const parts = openFolder(next);
    const extra = parts.map(drawFolder).join("\n").length - drawFolder(next).length;
    if (extra > left) continue;
    left -= extra;
    shown = shown.flatMap((one) => (one === next ? parts : [one]));
    closed.push(...parts.filter(({ open }) => !open));
  }
  shown.sort((a, b) => (a.folder < b.folder ? -1 : 1));
  return { shown, text: shown.map(drawFolder).join("\n").slice(0, mostForFolders) };
}

function firstLines(root, file, count) {
  const full = path.join(root, file);
  if (!statSync(full).isFile() || statSync(full).size > largestFile) return "";
  const text = readFileSync(full, "utf8");
  if (text.includes("\0")) return "";
  return text.split("\n").filter((line) => line.trim()).slice(0, count).map((line) => line.slice(0, 140)).join("\n");
}

// The biggest file of the most common kind says the most about a folder. Hidden files can hold secrets, so they are left out.
function sampleOf(root, files) {
  const open = files.filter((file) => !file.split("/").some((part) => part.startsWith(".")));
  const size = (file) => statSync(path.join(root, file)).size;
  for (const [kind] of kinds(open).slice(0, 3)) {
    const same = open.filter((file) => (path.extname(file) || "no ending") === kind && size(file) <= largestFile);
    const file = same.sort((a, b) => size(b) - size(a))[0];
    const lines = file && firstLines(root, file, 8);
    if (lines) return `${file}\n${lines.replace(/^/gm, "    ")}`;
  }
  return null;
}

// One page about the project, made without any AI. It has a fixed largest size, however big the project is.
export function lookAt(root) {
  const files = projectFiles(root);
  if (!files.length) return "The project has no files yet.";
  const { shown, text } = foldersThatFit(files);
  const readme = files.find((file) => /^readme(\.|$)/i.test(file));
  const folders = shown.filter(({ folder }) => folder !== ".").map((one) => one.files).sort((a, b) => b.length - a.length);
  let left = mostForFirstLines;
  const samples = [];
  for (const inside of folders) {
    const sample = sampleOf(root, inside);
    if (!sample) continue;
    if (sample.length > left) break;
    left -= sample.length;
    samples.push(sample);
  }
  return [
    `${files.length} files. Folders, with how many files are in each:\n${text}`,
    readme && `${readme}, the start:\n${firstLines(root, readme, 40).slice(0, mostForReadme)}`,
    samples.length && `The first lines of the biggest file in each folder, largest folders first:\n${samples.join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
