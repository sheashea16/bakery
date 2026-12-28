import { emitKeypressEvents } from "node:readline";

const letters = `
██████╗  █████╗ ██╗  ██╗███████╗██████╗ ██╗   ██╗
██╔══██╗██╔══██╗██║ ██╔╝██╔════╝██╔══██╗╚██╗ ██╔╝
██████╔╝███████║█████╔╝ █████╗  ██████╔╝ ╚████╔╝
██╔══██╗██╔══██║██╔═██╗ ██╔══╝  ██╔══██╗  ╚██╔╝
██████╔╝██║  ██║██║  ██╗███████╗██║  ██║   ██║
╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝   ╚═╝`.slice(1);
const lettersWidth = 50;
const crust = { full: "38;2;224;164;88", basic: "38;5;179" };
const spinner = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

export class Stopped extends Error {}

// Text from a stranger's recipe must not be able to move the cursor or recolor the screen.
export const plain = (text) => text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ");

export function wrap(text, width) {
  return text.split("\n").flatMap((line) => {
    const rows = [""];
    for (const word of line.split(" ")) {
      if (rows.at(-1) && rows.at(-1).length + 1 + word.length > width) rows.push(word);
      else rows[rows.length - 1] += rows.at(-1) ? ` ${word}` : word;
    }
    return rows;
  });
}

export function openSlides({ input = process.stdin, output = process.stdout, env = process.env } = {}) {
  const paint = (code, text) => (env.NO_COLOR ? text : `\x1b[${code}m${text}\x1b[0m`);
  const bread = (text) => paint(/truecolor|24bit/.test(env.COLORTERM ?? "") ? crust.full : crust.basic, text);
  const dim = (text) => paint("2", text);
  const bold = (text) => paint("1", text);
  const width = () => Math.min((output.columns ?? 80) - 4, 64);
  const height = () => (output.rows ?? 24) - 2;
  let onKey = null;
  let onStop = null;
  let redraw = null;
  let stopped = false;

  const hear = (text, key) => {
    if (key.ctrl && key.name === "c") {
      stopped = true;
      onStop?.(new Stopped());
    } else onKey?.(text, key);
  };
  const again = () => redraw?.();
  emitKeypressEvents(input);
  input.setRawMode?.(true);
  input.on("keypress", hear);
  input.resume();
  output.on("resize", again);
  output.write("\x1b[?1049h\x1b[?25l");

  const draw = (text) => output.write(`\x1b[H\x1b[2J\n${text.split("\n").map((line) => `  ${line}`).join("\r\n")}`);

  // Shows a slide until finish is called. Keys and Ctrl+C belong to the slide that is showing.
  function slide(render, start) {
    return new Promise((resolve, reject) => {
      const end = (settle) => (value) => {
        onKey = onStop = redraw = null;
        clearInterval(timer);
        settle(value);
      };
      let timer;
      onStop = end(reject);
      if (stopped) return onStop(new Stopped());
      redraw = () => draw(render());
      timer = start({ finish: end(resolve), fail: end(reject), listen: (press) => (onKey = (...key) => (press(...key), redraw?.())) });
      redraw?.();
    });
  }

  function pick(title, options, { above = "", many = false } = {}) {
    let at = 0;
    const chosen = new Set(options.filter(({ on }) => on));
    const row = (option, index) => {
      const box = many ? `[${chosen.has(option) ? "x" : " "}] ` : "";
      return index === at ? bread(`> ${box}${option.label}`) : `  ${box}${option.label}`;
    };
    const keys = many ? "space to pick, enter to continue" : "enter to pick";
    const render = () => [bold(title), "", ...(above ? [...above.split("\n"), ""] : []), ...options.map(row), "", dim(keys)].join("\n");
    return slide(render, ({ finish, listen }) => {
      listen((text, { name }) => {
        if (name === "up" || name === "k") at = (at + options.length - 1) % options.length;
        if (name === "down" || name === "j") at = (at + 1) % options.length;
        if (name === "space" && many) chosen.has(options[at]) ? chosen.delete(options[at]) : chosen.add(options[at]);
        if (name === "return" || name === "enter") finish(many ? options.filter((option) => chosen.has(option)).map(({ value }) => value) : options[at].value);
      });
    });
  }

  return {
    pick,
    width,

    // Shows a slide that moves while the work goes on.
    during(work, render) {
      let turn = 0;
      const look = () => render(bread(spinner[turn % spinner.length]), { bread, dim, bold });
      return slide(look, ({ finish, fail }) => {
        work.then(finish, fail);
        return setInterval(() => (turn++, redraw?.()), 90);
      });
    },

    logo: () => bread((output.columns ?? 80) < lettersWidth + 4 ? "BAKERY" : letters),

    type(title, { problem = "" } = {}) {
      let typed = "";
      const render = () => [bold(title), "", `${bread(">")} ${typed.slice(-width())}\x1b[7m \x1b[0m`, "", ...(problem ? [...wrap(problem, width()), ""] : []), dim("enter to continue, empty to go back")].join("\n");
      return slide(render, ({ finish, listen }) => {
        listen((text, { name, ctrl, meta }) => {
          if (name === "return" || name === "enter") finish(typed.trim());
          else if (name === "backspace") typed = typed.slice(0, -1);
          else if (text && !ctrl && !meta) typed += plain(text).trim();
        });
      });
    },

    read(title, text) {
      let top = 0;
      const rows = () => wrap(plain(text), width());
      const room = () => Math.max(height() - 5, 3);
      const last = () => Math.max(rows().length - room(), 0);
      const render = () => [bold(title), "", ...rows().slice(top, top + room()), "", dim(last() ? "up and down to read, enter to go back" : "enter to go back")].join("\n");
      return slide(render, ({ finish, listen }) => {
        listen((_, { name }) => {
          if (name === "up" || name === "k") top = Math.max(top - 1, 0);
          if (name === "down" || name === "j") top = Math.min(top + 1, last());
          if (name === "pagedown" || name === "space") top = Math.min(top + room(), last());
          if (name === "pageup") top = Math.max(top - room(), 0);
          if (name === "return" || name === "enter") finish();
        });
      });
    },

    // The last slide stays in the terminal after the others are gone.
    close(text = "") {
      input.off("keypress", hear);
      output.off("resize", again);
      input.setRawMode?.(false);
      input.pause();
      output.write("\x1b[?25h\x1b[?1049l");
      if (text) output.write(`\n${text.split("\n").map((line, index) => `  ${index ? line : bold(line)}`).join("\n")}\n\n`);
    },
  };
}
