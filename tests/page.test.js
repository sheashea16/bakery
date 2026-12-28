const { test } = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const read = (file) => readFileSync(join(__dirname, "..", file), "utf8");

test("the page promises exactly what the bake skill asks for", () => {
  const skill = [...read("skills/bake/SKILL.md").matchAll(/^- (.+)$/gm)].map((m) => m[1]);
  const list = read("docs/index.html").match(/<ul id="ready">(.*?)<\/ul>/s)[1];
  const page = [...list.matchAll(/<li>(.*?)<\/li>/gs)].map((m) => m[1]);
  assert.ok(skill.length > 0);
  assert.deepStrictEqual(page, skill);
});
