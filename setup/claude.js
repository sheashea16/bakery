import { spawn } from "node:child_process";
import { bakeryHome } from "../checks/project.js";

export function run(command, args, { cwd, input = "", env = {}, signal } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, signal, env: { ...process.env, ...env } });
    let output = "";
    let errors = "";
    child.stdout.on("data", (text) => (output += text));
    child.stderr.on("data", (text) => (errors += text));
    child.stdin.on("error", () => {});
    child.on("error", (error) => resolve({ ok: false, missing: error.code === "ENOENT", output, errors }));
    child.on("close", (status) => resolve({ ok: status === 0, output, errors }));
    child.stdin.end(input);
  });
}

export async function whyNoClaude() {
  const { ok, missing } = await run("claude", ["auth", "status"]);
  if (missing) return "This needs Claude Code. Install it from https://claude.com/claude-code, then run bakery setup again.";
  return ok ? null : "Claude Code is not signed in. Run claude auth login, then run bakery setup again.";
}

// One conversation with Claude, so each step remembers what the one before it saw.
// With a schema, Claude answers from what it was given and opens nothing. Without one, it can read the project and write only the bakery's own files. It can never run commands: the bakery runs the checks and tells Claude what happened.
export function talkToClaude(root, signal) {
  let session = null;
  return async (message, schema) => {
    const args = ["-p", "--output-format", "json", "--permission-mode", "dontAsk", "--strict-mcp-config"];
    if (schema) args.push("--tools", "", "--json-schema", JSON.stringify(schema));
    else args.push("--tools", "Read,Grep,Glob,Edit,Write", "--allowedTools", "Edit(.bakery/**)", "Edit(.github/workflows/bakery-check.yml)");
    if (session) args.push("--resume", session);
    const { output, errors } = await run("claude", args, { cwd: root, input: message, env: { BAKERY_SETUP: "1" }, signal });
    const answer = parse(output);
    if (!answer || answer.is_error) throw new Error(`Claude stopped: ${answer?.result || errors.trim() || "it gave no answer"}`);
    session = answer.session_id;
    return schema ? answer.structured_output : answer.result;
  };
}

function parse(output) {
  try {
    return JSON.parse(output);
  } catch {
    return null;
  }
}

// The hooks and /bake come from the plugin, so the setup is not done until Claude Code has it.
export async function addPlugin() {
  const { output } = await run("claude", ["plugin", "list", "--json"]);
  const installed = (parse(output) ?? []).find(({ id }) => id?.startsWith("bakery@"));
  if (installed) {
    await run("claude", ["plugin", "marketplace", "update", installed.id.split("@")[1]]);
    await run("claude", ["plugin", "update", installed.id]);
    return true;
  }
  return (await run("claude", ["plugin", "install", "bakery", "--marketplace", bakeryHome])).ok;
}
