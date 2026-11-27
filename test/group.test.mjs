// Checks the group module and the director that the build writes into plugin/ (docs/group.md#group-object, docs/group.md#souls).
// The module maker/game-studios.js imports nothing and its group() equals the json object of docs/group.md#group-object; the director
// holds the release CLAUDE.md with its imports resolved. It reads the folders that `make build` writes, so it runs after the build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("maker/game-studios.js imports nothing", () => {
  const source = readFileSync(join(ROOT, "maker", "game-studios.js"), "utf8");
  assert.equal(/^\s*import\s/m.test(source), false, "maker/game-studios.js has an import");
});

test("group() equals the json object of docs/group.md#group-object", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const lines = readFileSync(join(ROOT, "docs", "group.md"), "utf8").split("\n");
  const start = lines.indexOf("## Group object");
  const end = lines.indexOf("## Settings of the release");
  const open = lines.indexOf("```json", start);
  const close = lines.indexOf("```", open + 1);
  assert.ok(start !== -1 && open > start && close > open && close < end, "docs/group.md#group-object holds no json block");
  assert.deepEqual(group(), JSON.parse(lines.slice(open + 1, close).join("\n")));
});

test("the director holds the release CLAUDE.md with its imports resolved", () => {
  const director = readFileSync(join(ROOT, "plugin", ".claude", "agents", "game-studios", "director.md"), "utf8");
  assert.ok(director.startsWith("---\nname: director\n"), "director.md has no name in its frontmatter");
  assert.equal(director.split("\n").some((line) => line.startsWith("@")), false, "an import line is left in director.md");
  assert.ok(director.includes("# Directory Structure"), "the directory-structure import is not resolved");
});

// The rules of the group object are a list of text, as the group schema of the agents plugin (docs/spec/makers.md#listing) states;
// the agents listing refuses a group whose rules are another form.
test("group() holds rules as a list of text", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const { rules } = group();
  assert.ok(Array.isArray(rules), `rules is not a list: ${JSON.stringify(rules)}`);
  assert.ok(rules.every((rule) => typeof rule === "string"), "rules holds an entry that is not text");
});

// Each agent names its CLI, which the group schema of the agents plugin requires (docs/spec/makers.md#listing); the listing refuses an
// agent without one. The group runs on claude only (clis).
test("every agent of group() names claude as its cli", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const missing = group().agents.filter((agent) => agent.cli !== "claude").map((agent) => agent.name);
  assert.deepEqual(missing, [], `agents without cli claude: ${missing.join(", ")}`);
});

test("every folder of group() is a folder path ending with a slash, and the project file lives in .game-studios/", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const folders = group().folders;
  const files = folders.filter((folder) => !folder.endsWith("/"));
  assert.deepEqual(files, [], "folders that name a file; the contract allows folder paths only");
  assert.ok(folders.includes(".game-studios/"), "folders holds .game-studios/");
});

test("the rules of group() point the souls to .game-studios/ for the project file and the technical preferences", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const rules = group().rules.join("\n");
  assert.ok(rules.includes(".game-studios/project.yaml"), rules);
  assert.ok(rules.includes(".game-studios/technical-preferences.md"), rules);
});
