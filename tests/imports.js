import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "checks", "command", "hooks", "setup", "tests"], { encoding: "utf8" }).trim().split("\n");
for (const file of files) {
  for (const [, target] of readFileSync(file, "utf8").matchAll(/^import .* from "(\.[^"]+)"/gm)) {
    console.log(`${file} -> ${path.join(path.dirname(file), target)}`);
  }
}
