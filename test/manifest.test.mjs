// Checks the plugin manifest and the package file list against the validators of @soksak/plugin-api (docs/group.md#maker-folder):
// plugin.json passes validateManifest, its contributed maker module is a file of the package, and the files of package.json pass
// validateReleaseFiles and name only plugin.json, maker/ and plugin/.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { validateManifest, validateReleaseFiles } from "@soksak/plugin-api";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));

test("plugin.json passes validateManifest and returns the manifest unchanged", () => {
  const manifest = readJson("plugin.json");
  assert.equal(validateManifest(manifest), manifest);
});

test("the maker module that plugin.json contributes is a file of the package", () => {
  const manifest = readJson("plugin.json");
  const maker = manifest.contributes["agents.makers"].map((item) => item.module);
  assert.deepEqual(maker, ["maker/game-studios.js"]);
  assert.ok(existsSync(join(ROOT, "maker", "game-studios.js")), "maker/game-studios.js is not built");
});

test("the files of package.json pass validateReleaseFiles and name plugin.json, maker/ and plugin/ only", () => {
  const files = validateReleaseFiles(readJson("package.json"));
  assert.deepEqual([...files].sort(), ["maker", "plugin", "plugin.json"]);
});
