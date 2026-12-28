import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { mapFile, projectFiles, runShell } from "./project.js";

const list = (text) => text.split(",").map((item) => item.trim()).filter(Boolean);

export function readMap(root) {
  const file = path.join(root, mapFile);
  if (!existsSync(file)) return [];
  const features = [];
  const above = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const feature = line.match(/^(\s*)- ([^:]+):\s*(.*)$/);
    const detail = line.match(/^\s+(in|uses|try):\s*(.*)$/);
    if (feature) {
      const [, space, name, does] = feature;
      while (above.length && above.at(-1).indent >= space.length) above.pop();
      const found = { name: name.trim(), does, indent: space.length, parent: above.at(-1)?.name ?? null, in: [], uses: [], try: "" };
      features.push(found);
      above.push(found);
    } else if (detail && features.length) {
      const [, key, value] = detail;
      features.at(-1)[key] = key === "try" ? value : list(value);
    }
  }
  return features;
}

export function ownerOf(features, file) {
  const matches = features.flatMap((feature) =>
    feature.in.filter((place) => covers(place, file)).map((place) => ({ feature, closeness: place === file ? Infinity : place.replace(/\/\*\*$/, "/").length })),
  );
  return matches.sort((a, b) => b.closeness - a.closeness)[0]?.feature ?? null;
}

function covers(place, file) {
  if (place.endsWith("/**")) return file.startsWith(place.slice(0, -2));
  return place === file || path.posix.dirname(file) === place;
}

export function checkPlace(root, files) {
  const features = readMap(root);
  return files
    .filter((file) => !file.startsWith(".bakery/") && !ownerOf(features, file))
    .map((file) => ({
      where: file,
      what: "This file is not in any place on the project map.",
      why: "Files end up in odd places when nothing says where they belong.",
      fix: `Move it to the part it belongs to: ${features.map(({ name, in: places }) => `${name} (${places.join(", ")})`).join("; ")}. If the project really needs a new part, add it to ${mapFile} and say what it does.`,
    }));
}

export function checkMap(root, config) {
  const features = readMap(root);
  if (!features.length) return [{ where: mapFile, what: "There is no project map.", why: "It is the first thing Claude reads.", fix: "Write one. The set-up skill shows how." }];
  const files = projectFiles(root);
  return [...checkPlace(root, files), ...checkNames(features), ...checkPlaces(features, files), ...checkCircles(features), ...checkUses(root, features, config)];
}

const onMap = (what, fix) => ({ where: mapFile, what, why: "A wrong map sends Claude the wrong way.", fix });

function checkNames(features) {
  const names = features.map(({ name }) => name);
  const repeated = names.filter((name, index) => names.indexOf(name) !== index).map((name) => onMap(`"${name}" is on the map twice.`, "Give each part its own name."));
  const unknown = features.flatMap(({ name, uses }) =>
    uses.filter((other) => !names.includes(other)).map((other) => onMap(`"${name}" uses "${other}", which is not on the map.`, "Fix the name or add the part.")),
  );
  const silent = features.filter(({ does }) => !does).map(({ name }) => onMap(`"${name}" does not say what it does.`, "Add a few words after the colon."));
  return [...repeated, ...unknown, ...silent];
}

function checkPlaces(features, files) {
  return features.flatMap(({ name, in: places }) =>
    places.filter((place) => !files.some((file) => covers(place, file))).map((place) => onMap(`"${name}" points at ${place}, and nothing is there.`, "Point it at the right place or remove it.")),
  );
}

function checkCircles(features) {
  const uses = new Map(features.map((feature) => [feature.name, feature.uses]));
  const reaches = (from, target, seen = new Set()) =>
    (uses.get(from) ?? []).some((next) => next === target || (!seen.has(next) && reaches(next, target, seen.add(next))));
  return features
    .filter(({ name }) => reaches(name, name))
    .map(({ name }) => onMap(`"${name}" ends up using itself.`, "Move the shared piece into its own part, so the arrows only go one way."));
}

function readImports(root, features, command) {
  const { ok, output } = runShell(root, command);
  if (!ok) return { problems: [{ where: command, what: "The command that lists what uses what failed.", why: "", fix: "Fix the command.", output: output.slice(-2000) }], pairs: [] };
  const pairs = output
    .split("\n")
    .map((line) => line.split(" -> ").map((file) => file.trim()))
    .filter((pair) => pair.length === 2)
    .map(([from, to]) => ({ from, to, user: ownerOf(features, from), used: ownerOf(features, to) }))
    .filter(({ user, used }) => user && used && user !== used);
  return { problems: [], pairs };
}

function isInside(features, inner, outer) {
  const parent = features.find(({ name }) => name === inner.parent);
  return Boolean(parent) && (parent === outer || isInside(features, parent, outer));
}

function checkUses(root, features, config) {
  if (!config.imports) return [];
  const { problems, pairs } = readImports(root, features, config.imports);
  const forbidden = pairs.filter(({ user, used }) => !user.uses.includes(used.name) && !isInside(features, used, user));
  return [
    ...problems,
    ...forbidden.map(({ from, to, user, used }) => ({
      where: from,
      what: `"${user.name}" uses "${used.name}" (${to}), and the map does not say it may.`,
      why: "The map only helps if the code follows it.",
      fix: `"${user.name}" may use: ${user.uses.join(", ") || "nothing"}. Move the code, or pass in what it needs. If it really should use "${used.name}", change the map.`,
    })),
  ];
}

export function drawMap(root, only) {
  const features = readMap(root);
  const chosen = only ? features.filter((feature) => feature.name === only || isInside(features, feature, features.find(({ name }) => name === only) ?? {})) : features;
  const depth = (feature) => (feature.parent ? 1 + depth(features.find(({ name }) => name === feature.parent)) : 0);
  return chosen
    .map((feature) => {
      const space = "  ".repeat(depth(feature));
      const usedBy = features.filter(({ uses }) => uses.includes(feature.name)).map(({ name }) => name);
      const details = [
        feature.in.length && `in: ${feature.in.join(", ")}`,
        feature.uses.length && `uses: ${feature.uses.join(", ")}`,
        usedBy.length && `used by: ${usedBy.join(", ")}`,
        only && feature.try && `try: ${feature.try}`,
      ].filter(Boolean);
      return `${space}${feature.name}: ${feature.does}${details.length ? ` [${details.join(" | ")}]` : ""}`;
    })
    .join("\n");
}
