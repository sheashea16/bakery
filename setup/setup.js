import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { approve } from "../checks/approved.js";
import { countOld } from "../checks/old.js";
import { bakeryHome, clearState, git, mapFile, readConfig, settingsFile } from "../checks/project.js";
import { addPlugin, run, talkToClaude, whyNoClaude } from "./claude.js";
import { fetchRecipes, ownRecipes, readLink, saveRecipe } from "./recipes.js";
import { openSlides, plain, Stopped, wrap } from "./slides.js";
import { steps, tryStep } from "./steps.js";

const workflow = ".github/workflows/bakery-check.yml";
const codexAudit = "codex exec - --ignore-user-config --sandbox workspace-write --skip-git-repo-check";
const mostTries = 3;
const closing = ["SIGHUP", "SIGTERM", "SIGINT"];
const hasFile = (root, file) => existsSync(path.join(root, file));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mapSchema = { type: "object", properties: { map: { type: "string", description: "All of .bakery/map.md" } }, required: ["map"] };

export async function setUp(root, streams = {}) {
  const input = streams.input ?? process.stdin;
  if (!input.isTTY) {
    console.error("Run bakery setup yourself, in a terminal.");
    return 1;
  }
  const slides = openSlides(streams);
  const stop = new AbortController();
  let before = null;
  let finished = false;
  const closed = () => {
    if (!finished) before?.undo();
    process.exit(1);
  };
  for (const signal of closing) process.once(signal, closed);
  try {
    const problem = await slides.during(Promise.all([whyNoClaude(), pause(streams.logoTime ?? 1500)]).then(([reason]) => reason), (spin) => `${slides.logo()}\n\n${spin} Looking around your project...`);
    if (problem) return end(slides, problem, 1);

    const found = readConfig(root);
    const settings = found?.broken ? null : found;
    const talk = talkToClaude(root, stop.signal);
    // Looking takes a minute or two, so it goes on while the person picks. Nothing is written yet.
    const looking = lookAround(root, talk);
    looking.catch(() => {});
    const on = (step) => (settings?.steps ? settings.steps.includes(step) : step !== "audit");
    const picked = await slides.pick(
      "What has to pass before a PR?",
      [
        { label: "Lint", value: "lint", on: on("lint") },
        { label: "Tests", value: "tests", on: on("tests") },
        { label: "Use the app", value: "app", on: on("app") },
        { label: "ChatGPT audit", value: "audit", on: on("audit") },
      ],
      { many: true },
    );

    before = remember(root);
    const { working, broken } = await writeAll(root, { slides, picked, looking, talk, settings });
    approve(root, readConfig(root), "tests");
    approve(root, readConfig(root), "rules");
    clearState(root, "passed", "turn-start", "failing");
    finished = true;
    before.forget();
    const added = await slides.during(addPlugin(), (spin) => `${spin} Adding /bake to Claude Code...`);

    const recipe = await loadRecipe(root, slides, stop.signal).catch(skipWhenStopped);
    end(slides, summary({ working, broken, old: countOld(root), recipe, added, noCodex: picked.includes("audit") && !(await run("codex", ["login", "status"])).ok }), 0);
    if (recipe?.build) spawnSync("claude", [`Use the bakery's recipe skill to build the recipe in recipes/${recipe.name}`], { cwd: root, stdio: "inherit" });
    return 0;
  } catch (error) {
    stop.abort();
    if (!finished) before?.undo();
    const what = finished ? "The checks are set up, but the last part did not finish." : "Nothing was changed.";
    const why = error instanceof Stopped ? "" : `\n\n${wrap(plain(error.message), slides.width()).join("\n")}`;
    return end(slides, `Stopped. ${what}${why}`, 1);
  } finally {
    for (const signal of closing) process.off(signal, closed);
  }
}

function end(slides, text, status) {
  slides.close(text);
  return status;
}

function skipWhenStopped(error) {
  if (error instanceof Stopped) return null;
  throw error;
}

// Claude gets only the part of the guide that a step needs.
function guide(part) {
  const text = readFileSync(path.join(bakeryHome, "skills/set-up/SKILL.md"), "utf8");
  return text.match(new RegExp(`^## ${part}\\. [\\s\\S]*?(?=^## )`, "m"))[0].trim();
}

function lookAround(root, talk) {
  const old = hasFile(root, mapFile) ? `\n\nThere is a map already. Keep what is right:\n${readFileSync(path.join(root, mapFile), "utf8")}` : "";
  return talk(
    `You are setting up the bakery in this project, one step at a time. The bakery talks to the person, runs every command and approves the result.\n\nFirst step: look around the project and answer with the map. See which folders and files there are first, then open only the files you need to know what a part does.\n- Every file needs a place, also ${workflow}, which the bakery adds.\n- One part for each job, not one for each folder. Use /** for a folder whose insides belong together.\n\n${guide(1)}${old}`,
    mapSchema,
  );
}

function put(root, file, text) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
}

// Keeps a copy of everything the setup may write, to put back if it stops halfway.
function remember(root, places = [".bakery", workflow]) {
  const room = mkdtempSync(path.join(tmpdir(), "bakery-before-"));
  const had = places.filter((place) => hasFile(root, place));
  for (const place of had) cpSync(path.join(root, place), path.join(room, place), { recursive: true });
  const forget = () => rmSync(room, { recursive: true, force: true });
  const undo = () => {
    for (const place of places) rmSync(path.join(root, place), { recursive: true, force: true });
    for (const place of had) cpSync(path.join(room, place), path.join(root, place), { recursive: true });
    if (!had.includes(workflow)) for (const folder of [".github/workflows", ".github"]) removeIfEmpty(path.join(root, folder));
    forget();
  };
  return { undo, forget };
}

function removeIfEmpty(folder) {
  if (existsSync(folder) && !readdirSync(folder).length) rmdirSync(folder);
}

async function writeAll(root, { slides, picked, looking, talk, settings }) {
  const todo = ["map", "lint", "tests", "app"].filter((name) => name === "map" || picked.includes(name));
  const state = Object.fromEntries(todo.map((name) => [name, "waiting"]));
  const render = (spin, { bread, bold, dim }) => {
    const signs = { waiting: " ", working: spin, done: bread("✓"), failed: "✗" };
    const row = (name) => `  ${signs[state[name]]} ${steps[name].label}`;
    return [bold("Setting up..."), "", ...todo.map((name) => (state[name] === "waiting" ? dim(row(name)) : row(name)))].join("\n");
  };

  const work = async () => {
    const broken = {};
    for (const name of todo) {
      state[name] = "working";
      const copy = remember(root);
      const problem = name === "map" ? await writeMap(root, { picked, looking, talk, settings }) : await writeStep(root, name, talk, name === todo[1]);
      state[name] = problem ? "failed" : "done";
      if (!problem) {
        copy.forget();
        continue;
      }
      if (name === "map") throw new Error(`The map does not match the project:\n${problem}`);
      copy.undo();
      broken[name] = problem;
    }
    const working = picked.filter((name) => !broken[name]);
    keepSettings(root, { steps: working });
    return { working, broken };
  };
  return slides.during(work(), render);
}

function keepSettings(root, changes) {
  const settings = hasFile(root, settingsFile) ? JSON.parse(readFileSync(path.join(root, settingsFile), "utf8")) : {};
  put(root, settingsFile, `${JSON.stringify({ ...settings, ...changes }, null, 2)}\n`);
}

function mainBranch(root) {
  return git(root, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"])?.replace(/^origin\//, "") ?? git(root, ["branch", "--show-current"]) ?? "main";
}

async function writeMap(root, { picked, looking, talk, settings }) {
  let { map } = await looking;
  if (!hasFile(root, workflow)) put(root, workflow, readFileSync(path.join(bakeryHome, "skills/set-up/bakery-check.yml"), "utf8"));
  const { audit, ...outside } = settings?.outside ?? {};
  keepSettings(root, {
    base: settings?.base ?? mainBranch(root),
    checks: Object.fromEntries(Object.entries(settings?.checks ?? {}).filter(([name]) => picked.includes(name === "tests" ? "tests" : "lint"))),
    tests: settings?.tests ?? [],
    locked: [...new Set([...(settings?.locked ?? []), workflow])],
    outside: picked.includes("audit") ? { ...outside, audit: audit ?? codexAudit } : outside,
  });
  for (let tries = 1; ; tries++) {
    put(root, mapFile, `${map.trim()}\n`);
    const problem = await tryStep(root, "map");
    if (!problem || tries === mostTries) return problem;
    ({ map } = await talk(`The map is not right yet. Answer with the whole map again.\n\n${problem}`, mapSchema));
  }
}

async function writeStep(root, name, talk, first) {
  const parts = [...(first ? [2] : []), ...(name === "lint" ? [3] : [])].map(guide);
  let message = ["Next step.", steps[name].ask, "Open only the files this step needs.", ...parts].join("\n\n");
  for (let tries = 1; ; tries++) {
    await talk(message);
    const problem = await tryStep(root, name);
    if (!problem || tries === mostTries) return problem;
    message = `Not right yet. If the project itself is broken, and not what you wrote, leave it and say so.\n\n${problem}`;
  }
}

async function loadRecipe(root, slides, signal) {
  const own = ownRecipes();
  for (;;) {
    const choice = await slides.pick("Load a recipe?", [{ label: "Skip", value: null }, ...own.map((recipe) => ({ label: recipe.title, value: recipe })), { label: "Paste a GitHub link", value: "link" }]);
    if (!choice) return null;
    const answer = choice === "link" ? await recipeFromLink(root, slides, signal) : await confirmRecipe(root, slides, choice);
    if (answer) return answer;
  }
}

async function recipeFromLink(root, slides, signal) {
  let problem = "";
  for (;;) {
    const link = await slides.type("Paste a GitHub link", { problem });
    if (!link) return null;
    const address = readLink(link);
    problem = "That is not a link to a GitHub repository or folder.";
    if (!address) continue;
    const { ok, recipes, forget } = await slides.during(fetchRecipes(address, signal), (spin) => `${spin} Getting it...`);
    try {
      problem = ok ? "There is no recipe there. A recipe is a folder with a SKILL.md in it." : "Git could not get that. Is the link right, and can you open it?";
      if (!recipes.length) continue;
      const recipe = recipes.length === 1 ? recipes[0] : await slides.pick("Which one?", [...recipes.map((one) => ({ label: plain(one.title), value: one })), { label: "Go back", value: null }]);
      return recipe && (await confirmRecipe(root, slides, recipe));
    } finally {
      forget();
    }
  }
}

async function confirmRecipe(root, slides, recipe) {
  const text = [
    recipe.owner && `From ${recipe.owner} on GitHub. The bakery has not checked it.`,
    plain(recipe.get),
    recipe.need && `You need:\n${plain(recipe.need)}`,
    hasFile(root, `recipes/${recipe.name}`) && `You already have a recipe called ${recipe.name}. Yours stays as it is.`,
  ].filter(Boolean);
  const above = wrap(text.join("\n\n"), slides.width()).join("\n");
  for (;;) {
    const options = [
      { label: "Build it now", value: "build" },
      { label: "Save for later", value: "save" },
      ...(recipe.owner ? [{ label: "Read all of it", value: "read" }] : []),
      { label: "Go back", value: null },
    ];
    const choice = await slides.pick(plain(recipe.title), options, { above });
    if (!choice) return null;
    if (choice === "read") {
      await slides.read(plain(recipe.title), recipe.text);
      continue;
    }
    saveRecipe(root, recipe);
    return { name: recipe.name, title: plain(recipe.title), build: choice === "build" };
  }
}

function summary({ working, broken, old, recipe, added, noCodex }) {
  const names = { lint: "lint", tests: "tests", app: "app check", audit: "ChatGPT audit" };
  const list = working.map((name) => names[name]);
  const all = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)} are` : `${list[0]} ${list[0] === "tests" ? "are" : "is"}`;
  const reasons = { tests: "They do not pass today. Fix them, then run bakery setup again." };
  return [
    "You're set up.",
    "",
    list.length ? `${all[0].toUpperCase()}${all.slice(1)} on.` : "Only the map is on.",
    old && `${old} old problem${old === 1 ? "" : "s"} left alone.`,
    ...Object.keys(broken).flatMap((name) => ["", `${steps[name].label}: not on. ${reasons[name] ?? "Claude could not get it to work. Run bakery setup to try again."}`]),
    noCodex && "\n  The audit needs Codex. Install it and run codex login.",
    recipe && `${recipe.title} is saved in recipes/.`,
    "",
    !added && "Claude Code could not add the plugin. In Claude Code, type:\n  /plugin marketplace add sheashea16/bakery\n  /plugin install bakery@bakery\n",
    recipe?.build ? `Starting on ${recipe.title}...` : "Open Claude Code, then type /bake and what you want.",
  ]
    .filter((line) => typeof line === "string")
    .join("\n");
}
