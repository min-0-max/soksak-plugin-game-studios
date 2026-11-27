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
