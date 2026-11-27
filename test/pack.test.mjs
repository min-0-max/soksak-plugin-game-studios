// Checks the release that `make pack` writes (docs/group.md#maker-folder): the tarball of pnpm pack holds plugin.json, maker/ and
// plugin/, holds no source, test or release file, and its files pass validateReleaseFiles. It packs into a temporary folder, the
// command that make pack runs, so it runs after the build.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { validateReleaseFiles } from "@soksak/plugin-api";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("pnpm pack writes a tarball whose entries are plugin.json, maker/ and plugin/ and nothing else of the source", () => {
  const out = mkdtempSync(join(tmpdir(), "game-studios-pack-test-"));
  try {
    execFileSync("pnpm", ["pack", "--pack-destination", out], { cwd: ROOT, stdio: "pipe" });
    const tarball = join(out, "soksak-plugin-game-studios-0.0.1.tgz");
    const entries = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" }).split("\n").filter(Boolean);
    const inside = (path) => entries.includes(`package/${path}`);
    assert.ok(inside("plugin.json"), "the release holds no plugin.json");
    assert.ok(inside("maker/game-studios.js"), "the release holds no maker/game-studios.js");
    assert.ok(inside("plugin/hooks/hooks.json"), "the release holds no plugin/hooks/hooks.json");
    assert.ok(inside("plugin/.claude/agents/game-studios/director.md"), "the release holds no director soul");
    for (const forbidden of ["release/", "scripts/", "test/", "src/", "docs/"]) {
      assert.equal(entries.some((entry) => entry.startsWith(`package/${forbidden}`)), false, `the release holds ${forbidden}`);
    }
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    validateReleaseFiles(pkg);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
