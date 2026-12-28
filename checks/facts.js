import { mapFile, changedFiles, readConfig, readState } from "./project.js";
import { findSkips } from "./run.js";

export function pullRequestFacts(root) {
  const config = readConfig(root);
  const { version, passed, skipped } = JSON.parse(readState(root, "pr-check"));
  const locked = config.locked.map((entry) => entry.split("#")[0]);
  const settings = changedFiles(root, config.base).filter((file) => (file.startsWith(".bakery/") && file !== ".bakery/approved.json" && file !== mapFile) || locked.includes(file));
  const audited = config.outside.audit ? (readState(root, "audited") === version ? "yes" : "NO") : "no, none is set up";
  const used = JSON.parse(readState(root, "used") ?? "{}");
  const section = (title, items) => (items.length ? `${title}\n${items.map((item) => `- ${item}`).join("\n")}` : null);
  return [
    section("Passed", passed),
    section("Did not run", skipped),
    `Checked by another company's model: ${audited}`,
    section("Bugs fixed, each with a test that failed before the fix", JSON.parse(readState(root, "bugs") ?? "[]")),
    config.steps?.includes("app") && `Used like a person would: ${used.version === version ? used.what : "NO"}`,
    section("Rules skipped in the code", findSkips(root)),
    section("Rules or settings changed", settings),
    changedFiles(root, config.base).includes(mapFile) && "The project map changed.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
