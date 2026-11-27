// Checks the .claude/ references of the release build in plugin/ (scripts/paths.json, docs/group.md#project-relative-paths): every
// reference of the built folder is classified, each maker reference names the plugin variable, and no maker path is left relative.
// It reads the folder that `make build` writes, so it runs after the build.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { classifyText, readRules } from "../scripts/paths.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "plugin");

// listFiles returns every file under folder, relative to it, with a slash between the parts.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  });
}

test("the built folder exists; run make build first when this fails", () => {
  assert.ok(existsSync(join(PLUGIN, ".claude")), `${PLUGIN}/.claude is missing`);
});

test("every .claude/ reference of the built folder is classified, with no unclassified path", () => {
  const config = readRules();
  const errors = [];
  for (const rel of listFiles(join(PLUGIN, ".claude"))) {
    const bytes = readFileSync(join(PLUGIN, ".claude", rel));
    if (bytes.includes(0)) continue;
    errors.push(...classifyText(`.claude/${rel}`, bytes.toString("utf8"), config).errors);
  }
  assert.deepEqual(errors, []);
});

test("each maker reference of the built folder names the plugin variable, and no maker path is relative", () => {
  const config = readRules();
  const relative = [];
  for (const rel of listFiles(join(PLUGIN, ".claude"))) {
    const bytes = readFileSync(join(PLUGIN, ".claude", rel));
    if (bytes.includes(0)) continue;
    const { occurrences } = classifyText(`.claude/${rel}`, bytes.toString("utf8"), config);
    for (const occurrence of occurrences) {
      if (occurrence.kind === "maker" && occurrence.prefix !== config.rewrittenPrefix) relative.push(`.claude/${rel}:${occurrence.line}: ${occurrence.path}`);
    }
  }
  assert.deepEqual(relative, []);
});

test("every hook command of the built hooks.json names the plugin root, and each hook file is in the built hooks folder", () => {
  const written = JSON.parse(readFileSync(join(PLUGIN, "hooks", "hooks.json"), "utf8"));
  const commands = Object.values(written.hooks).flatMap((groups) => groups.flatMap((group) => group.hooks.map((item) => item.command)));
  assert.ok(commands.length > 0, "hooks.json holds no command");
  for (const command of commands) {
    assert.ok(!command.includes("$CLAUDE_PROJECT_DIR"), `command names the project folder: ${command}`);
    const names = [...command.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/\.claude\/hooks\/([^"\s;]+)/g)].map((match) => match[1]);
    assert.equal(names.length, 1, `command names one hook file: ${command}`);
    assert.ok(existsSync(join(PLUGIN, ".claude", "hooks", names[0])), `hook file is missing from the built folder: ${names[0]}`);
  }
});

// The project file of the group lives in .game-studios/ (scripts/paths.json relocations). No built file, including the group source,
// names the root project.yaml: a name is root when no .game-studios/ folder comes before it.
test("no built file names the root project.yaml", () => {
  const rootForm = /(?<!\.game-studios\/)(?:(?<=[^A-Za-z0-9_.-])|(?<=\\[tn]))project\.yaml(?![A-Za-z0-9_])/;
  const named = [join(PLUGIN), join(ROOT, "maker")].flatMap((folder) => listFiles(folder).map((rel) => join(folder, rel)))
    .filter((file) => !readFileSync(file).includes(0) && rootForm.test(readFileSync(file, "utf8")));
  assert.deepEqual(named, []);
});
