// The setup slides. Claude runs open, ask, did and end. The window runs show.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { emitKeypressEvents } from "node:readline";
import { fileURLToPath } from "node:url";

const logo = `
██████╗  █████╗ ██╗  ██╗███████╗██████╗ ██╗   ██╗
██╔══██╗██╔══██╗██║ ██╔╝██╔════╝██╔══██╗╚██╗ ██╔╝
██████╔╝███████║█████╔╝ █████╗  ██████╔╝ ╚████╔╝
██╔══██╗██╔══██║██╔═██╗ ██╔══╝  ██╔══██╗  ╚██╔╝
██████╔╝██║  ██║██║  ██╗███████╗██║  ██║   ██║
╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝   ╚═╝`.slice(1);

const styles = [
  { name: "Mostly pictures", about: "Picture first, almost no words", page: ["▓▓▓▓▓▓▓▓▓", "▓▓▓▓▓▓▓▓▓", "▓▓▓▓▓▓▓▓▓", "────     "] },
  { name: "A mix", about: "A picture, then a short explanation", page: ["▓▓▓▓▓▓▓▓▓", "▓▓▓▓▓▓▓▓▓", "─────────", "──────   "] },
  { name: "Mostly text", about: "A picture only when words aren't enough", page: ["─────────", "─────────", "─────────", "─────    "] },
  { name: "Skip", about: "Decide later" },
];
const reviewers = [
  { name: "Claude", about: "Runs on GitHub" },
  { name: "Codex", about: "Runs through ChatGPT" },
  { name: "Skip", about: "Decide later" },
];
const tidying = [
  { name: "Organize", about: "Sort the folders, then clean up the messiest code" },
  { name: "Skip", about: "Leave it as it is" },
];
const releases = [
  { name: "Together, when I say so", about: "Changes wait on a working branch" },
  { name: "On every merge", about: "Each merge goes straight to the live site" },
  { name: "Skip", about: "Decide later, or nothing to put live" },
];

const me = fileURLToPath(import.meta.url);
const [command, room, ...words] = process.argv.slice(2);
const text = words.join(" ").replaceAll("\\n", "\n");
const file = (name) => path.join(room, name);
const read = (name) => (existsSync(file(name)) ? readFileSync(file(name), "utf8") : null);
const write = (name, value) => (writeFileSync(file(`${name}.new`), value), renameSync(file(`${name}.new`), file(name)));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const testNames = () => [...readFileSync(path.join(path.dirname(me), "../bake/testing.md"), "utf8").matchAll(/^- \[ \] \*\*(.+?)\*\*/gm)].map(([, name]) => name);
const same = (a) => (b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const commands = {
  open() {
    if (process.platform !== "darwin") throw new Error("The slides only open on a Mac. Ask in the chat instead.");
    const folder = mkdtempSync(path.join(tmpdir(), "bakery-"));
    const start = path.join(folder, "bakery.command");
    writeFileSync(start, `#!/bin/sh\nclear\nexec "${process.execPath}" "${me}" show "${folder}"\n`, { mode: 0o755 });
    if (spawnSync("open", [start]).status !== 0) throw new Error("The window did not open. Ask in the chat instead.");
    console.log(folder);
  },
  async ask() {
    const names = text.split(",").filter((name) => name.trim());
    const wrong = names.filter((name) => !testNames().some(same(name)));
    if (wrong.length) throw new Error(`Not on the list of tests: ${wrong.join(", ")}`);
    write("recommended", text);
    while (!read("picks")) await wait(200);
    console.log(read("picks"));
  },
  did: () => appendFileSync(file("did"), `${text}\n`),
  end: () => write("end", text),
  show,
};

async function show() {
  const color = (code) => (words) => `\x1b[${code}m${words}\x1b[0m`;
  const bread = color(/truecolor|24bit/.test(process.env.COLORTERM ?? "") ? "38;2;224;164;88" : "38;5;179");
  const [bold, dim] = [color(1), color(2)];
  const spin = () => bread([..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"][Math.floor(Date.now() / 90) % 10]);
  const draw = (slide) => process.stdout.write(`\x1b[H\x1b[K\n${slide.split("\n").map((line) => `  ${line}\x1b[K`).join("\n")}\x1b[J`);
  let press = () => {};

  // Also when the window is closed, so Claude isn't left waiting.
  process.on("exit", () => read("picks") || write("picks", "The person closed the slides."));
  const leave = (last = "") => {
    process.stdout.write(`\x1b[?25h\x1b[?1049l${last}`);
    process.exit();
  };
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.on("keypress", (_, key) => (key.ctrl && key.name === "c" ? leave() : press(key.name)));
  for (const signal of ["SIGHUP", "SIGTERM"]) process.on(signal, () => leave());
  process.stdout.write("\x1b[?1049h\x1b[?25l");

  // Keeps a slide moving until there is something to go on with.
  async function during(slide, ready) {
    for (; ready() === null; await wait(90)) draw(slide());
    return ready();
  }

  function pick(title, options, { ticked, above } = {}) {
    let at = 0;
    const wide = Math.max(...options.map(({ name }) => name.length));
    const look = () => {
      const rows = options.map(({ name, about }, index) => {
        const label = `${index === at ? ">" : " "} ${ticked ? `[${ticked.has(name) ? "x" : " "}] ` : ""}${name.padEnd(wide)}`;
        return `${index === at ? bread(label) : label}${about ? `  ${dim(about)}` : ""}`;
      });
      draw([bold(title), "", ...(above?.(at) ?? []), ...rows, "", dim(ticked ? "space to pick, enter to continue" : "enter to pick")].join("\n"));
    };
    look();
    return new Promise((resolve) => {
      press = (key) => {
        if (["up", "left"].includes(key)) at = (at + options.length - 1) % options.length;
        if (["down", "right"].includes(key)) at = (at + 1) % options.length;
        const { name } = options[at];
        if (key === "space" && ticked) ticked.has(name) ? ticked.delete(name) : ticked.add(name);
        if (key !== "return") return look();
        press = () => {};
        resolve(ticked ? options.map((option) => option.name).filter((one) => ticked.has(one)) : name);
      };
    });
  }

  const pages = (at) => {
    const boxes = styles.filter(({ page }) => page).map(({ page }) => ["┌───────────┐", ...page.map((line) => `│ ${line} │`), "└───────────┘"]);
    return [...boxes[0].map((_, row) => boxes.map((box, index) => (index === at ? bread : dim)(box[row])).join("    ")), ""];
  };

  const title = (process.stdout.columns ?? 80) < 54 ? "BAKERY" : logo;
  const recommended = (await during(() => `${title.split("\n").map(bread).join("\n")}\n\n${spin()} Looking around your project...`, () => read("recommended"))).split(",");
  const tests = testNames().map((name) => ({ name, about: recommended.some(same(name)) ? "(recommended)" : "" }));
  const picked = await pick("Which tests should run?", tests, { ticked: new Set(tests.filter(({ about }) => about).map(({ name }) => name)) });
  const style = await pick("How should your pull requests look?", styles, { above: pages });
  const reviewer = await pick("Who should review your pull requests?", reviewers);
  const tidy = await pick("Clean up your project?", tidying);
  const live = await pick("How should changes go live?", releases);
  write("picks", JSON.stringify({ tests: picked, style, reviewer, tidy, live }));

  const todo = [...picked, ...(style === "Skip" ? [] : ["Pull request style"]), ...(reviewer === "Skip" ? [] : [`${reviewer} reviews`]), ...(live === "Skip" ? [] : ["Going live"])];
  const setting = () => {
    const did = (read("did") ?? "").split("\n");
    const now = todo.find((name) => !did.some(same(name)));
    const row = (name) => (did.some(same(name)) ? `  ${bread("✓")} ${name}` : name === now ? `  ${spin()} ${name}` : dim(`    ${name}`));
    return [bold("Setting up..."), "", ...todo.map(row)].join("\n");
  };
  const end = await during(setting, () => read("end"));
  leave(`\n  ${bold("You're set up.")}\n\n${end.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, "").replace(/^/gm, "  ")}\n\n`);
}

try {
  if (!commands[command]) throw new Error("Use open, ask, did or end.");
  await commands[command]();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
