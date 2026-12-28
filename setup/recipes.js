import { cpSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ownerOf, readMap } from "../checks/map.js";
import { bakeryHome, mapFile } from "../checks/project.js";
import { run } from "./claude.js";

export function readRecipe(folder) {
  const text = readFileSync(path.join(folder, "SKILL.md"), "utf8");
  const setting = (name) => text.match(new RegExp(`^\\s*${name}:\\s*(.+)$`, "m"))?.[1].trim();
  const part = (title) => text.match(new RegExp(`^## ${title}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
  const name = path.basename(folder).replace(/[^\w.-]+/g, "-");
  return { folder, name, text, title: setting("title") ?? name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " "), by: setting("made-by"), get: part("What you get") || (setting("description") ?? ""), need: part("What you need") };
}

export function recipesIn(place) {
  if (!existsSync(place)) return [];
  return readdirSync(place, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(place, entry.name, "SKILL.md")))
    .map(({ name }) => readRecipe(path.join(place, name)));
}

export const ownRecipes = () => recipesIn(path.join(bakeryHome, "recipes"));

export function readLink(link) {
  const [, owner, repo, branch, folder] = link.match(/^(?:https:\/\/)?github\.com\/([\w-][\w.-]*)\/([\w.-]+?)(?:\.git)?(?:\/(?:tree|blob)\/([\w.-]+)(?:\/([^?#]*))?)?\/?(?:[?#].*)?$/) ?? [];
  if (!owner || branch?.startsWith("-") || [repo, ...(folder ?? "").split("/")].includes("..")) return null;
  return { owner, address: `https://github.com/${owner}/${repo}.git`, branch, folder: (folder ?? "").replaceAll("%20", " ").replace(/\/?(SKILL\.md)?$/, "") };
}

export async function fetchRecipes({ owner, address, branch, folder }, signal) {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-recipe-"));
  const forget = () => rmSync(room, { recursive: true, force: true });
  const copy = path.join(room, address.split("/").at(-1).replace(/\.git$/, ""));
  const { ok } = await run("git", ["clone", "-q", "--depth", "1", ...(branch ? ["--branch", branch] : []), "--", address, copy], { env: { GIT_TERMINAL_PROMPT: "0" }, signal });
  const place = path.resolve(copy, folder);
  const inside = place === copy || place.startsWith(`${copy}/`);
  const found = ok && inside ? (existsSync(path.join(place, "SKILL.md")) ? [readRecipe(place)] : [...recipesIn(place), ...recipesIn(path.join(place, "recipes"))]) : [];
  return { ok, recipes: found.map((recipe) => ({ ...recipe, owner, from: address })), forget };
}

export function saveRecipe(root, { folder, name, from }) {
  const target = path.join(root, "recipes", name);
  if (existsSync(target)) return false;
  // A link in someone else's folder could point at any file on this computer.
  cpSync(folder, target, { recursive: true, filter: (file) => !lstatSync(file).isSymbolicLink() && path.basename(file) !== ".git" });
  if (from) writeFileSync(path.join(target, "from.txt"), `${from}\n`);
  if (!ownerOf(readMap(root), `recipes/${name}/SKILL.md`)) {
    const map = readFileSync(path.join(root, mapFile), "utf8").trimEnd();
    writeFileSync(path.join(root, mapFile), `${map}\n- recipes: how to make things that already work\n    in: recipes/**\n`);
  }
  return true;
}
