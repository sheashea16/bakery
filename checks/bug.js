import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { git, readConfig, runShell } from "./project.js";

// A test for a bug only counts when it fails while the bug is still there, and nothing else does.
export function proveBug(root, file) {
  const { checks, tests, heldBack } = readConfig(root);
  const command = typeof checks.tests === "string" ? checks.tests : checks.tests?.run;
  if (!command) return { problem: 'There is no check named "tests" in .bakery/bakery.json.' };
  if (!tests.some((folder) => file.startsWith(`${folder}/`))) return { problem: `${file} is not in a test folder: ${tests.join(", ")}.` };

  const { ok, output } = runShell(root, command);
  if (ok) return { problem: `The tests pass with ${file}, so it does not show the bug. Run this before you fix the code. If you did, the test needs to change.` };
  if (passWithout(root, file, command)) return { output: heldBack && output.includes(heldBack.folder) ? "" : output.trimEnd().split("\n").slice(-20).join("\n") };
  return { problem: `The tests also fail without ${file}. Get those to pass first, or nobody can tell what this one shows.` };
}

function passWithout(root, file, command) {
  const full = path.join(root, file);
  const written = readFileSync(full);
  const before = git(root, ["show", `HEAD:${file}`]);
  try {
    if (before === null) rmSync(full);
    else writeFileSync(full, `${before}\n`);
    return runShell(root, command).ok;
  } finally {
    writeFileSync(full, written);
  }
}
