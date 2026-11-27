// Checks the release build of the game-studios plugin on a fixture of the upstream layout (Donchitos/Claude-Code-Game-Studios). The
// build checks the sha256 of the release file before anything is extracted, copies the listed folders of .claude/ and LICENSE into
// plugin/, and copies nothing else (scripts/build-release.mjs, docs/group.md#maker-folder).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { buildRelease, CLAUDE_FOLDERS } from "../scripts/build-release.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TOP = "Claude-Code-Game-Studios-1.3.0";

// The files of the fixture release, relative to its top folder, with their modes. The folders of CLAUDE_FOLDERS hold one file each;
// unlisted/, settings.json and README.md are outside the copy list and must not be copied.
const FIXTURE = {
  ".claude/agents/x.md": { content: "---\nname: x\ndescription: Fixture agent.\n---\nRun `bash .claude/scripts/run.sh` and keep `.claude/settings.local.json` local.\nCheck with `godot --headless --path . -s res://.claude/scripts/godot-parse-check.gd -- res://src/a.gd`.\n", mode: 0o600 },
  ".claude/settings.json": { content: "{}\n", mode: 0o644 },
  ".claude/unlisted/y": { content: "not copied\n", mode: 0o644 },
  ".claude/skills/s/SKILL.md": { content: "---\nname: s\ndescription: Fixture skill.\n---\n", mode: 0o644 },
  ".claude/rules/r.md": { content: "rule\n", mode: 0o644 },
  ".claude/docs/d.md": { content: "doc\n", mode: 0o644 },
  ".claude/scripts/run.sh": { content: "#!/bin/sh\n", mode: 0o755 },
  ".claude/engines/e.md": { content: "engine\n", mode: 0o644 },
  ".claude/genres/g.md": { content: "genre\n", mode: 0o644 },
  ".claude/hooks/h.sh": { content: "#!/bin/sh\n", mode: 0o755 },
  "LICENSE": { content: "fixture MIT license of the upstream\n", mode: 0o644 },
  "README.md": { content: "# fixture\n", mode: 0o644 },
  "CLAUDE.md": { content: "# fixture master instructions\n", mode: 0o644 },
};

// Writes the fixture under one top folder, packs it as the codeload release file holds it, and returns the file with its sha256.
// files replaces the content and mode of a fixture file; omit drops the files of the named .claude/ folders.
function releaseFileOf(work, { omit = [], files = {} } = {}) {
  const parent = join(work, "src");
  const top = join(parent, TOP);
  const entries = { ...FIXTURE, ...files };
  for (const [path, { content, mode }] of Object.entries(entries)) {
    if (omit.some((folder) => path.startsWith(`.claude/${folder}/`))) continue;
    const file = join(top, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    chmodSync(file, mode);
  }
  const releaseFile = join(work, `${TOP}.tar.gz`);
  execFileSync("tar", ["-czf", releaseFile, "-C", parent, TOP]);
  return { releaseFile, sha256: createHash("sha256").update(readFileSync(releaseFile)).digest("hex") };
}

// Runs one case in its own work folder; the build output is written under out, which the case does not create beforehand.
async function withBuild(run) {
  const work = mkdtempSync(join(tmpdir(), "game-studios-release-test-"));
  try {
    await run({ work, out: join(work, "out") });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// Lists every file under folder, relative to it, with a slash between the parts.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  });
}

test("a release file whose sha256 differs from the pin is refused, names the file and both digests, and writes no file", () => withBuild(({ work, out }) => {
  const { releaseFile } = releaseFileOf(work);
  const pinned = "0".repeat(64);
  let error;
  try {
    buildRelease({ releaseFile, sha256: pinned, out });
  } catch (caught) {
    error = caught;
  }
  assert.ok(error, "a release file with a wrong sha256 was accepted");
  const found = createHash("sha256").update(readFileSync(releaseFile)).digest("hex");
  assert.ok(error.message.includes(releaseFile), `the error does not name the file: ${error.message}`);
  assert.ok(error.message.includes(pinned), `the error does not name the pinned value: ${error.message}`);
  assert.ok(error.message.includes(found), `the error does not name the found value: ${error.message}`);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a correct release file copies the listed folders of .claude/ and LICENSE, keeps the modes, and copies no other file", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out });

  const expected = [
    ".claude/agents/x.md",
    ".claude/skills/s/SKILL.md",
    ".claude/rules/r.md",
    ".claude/docs/d.md",
    ".claude/scripts/run.sh",
    ".claude/engines/e.md",
    ".claude/genres/g.md",
    ".claude/hooks/h.sh",
    "LICENSE",
  ];
  assert.deepEqual(listFiles(join(out, "plugin")).sort(), expected.sort());
  assert.equal(readFileSync(join(out, "plugin", "LICENSE"), "utf8"), FIXTURE.LICENSE.content);

  for (const path of expected) {
    const copied = join(out, "plugin", path);
    const source = join(work, "src", TOP, path);
    // A file with a .claude/ reference is rewritten by the path rules; the path tests below check its content.
    if (readFileSync(source, "utf8").includes(".claude/")) {
      assert.ok(existsSync(copied), `${path} was not copied`);
    } else {
      assert.deepEqual(readFileSync(copied), readFileSync(source), `${path} content`);
    }
    assert.equal(statSync(copied).mode & 0o777, statSync(source).mode & 0o777, `${path} mode`);
  }
  assert.equal(existsSync(join(out, "plugin", ".claude", "unlisted")), false, "unlisted/ was copied");
  assert.equal(existsSync(join(out, "plugin", ".claude", "settings.json")), false, "settings.json was copied");
  assert.equal(existsSync(join(out, "plugin", "README.md")), false, "README.md was copied");
}));

test("a release file without one of the listed folders is refused, names the folder, and writes no file", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, { omit: ["engines"] });
  assert.throws(() => buildRelease({ releaseFile, sha256, out }), /holds no \.claude\/engines folder/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("the build removes the plugin folder of an earlier build, so no stale file stays", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  mkdirSync(join(out, "plugin", ".claude", "gone"), { recursive: true });
  writeFileSync(join(out, "plugin", ".claude", "gone", "old.md"), "earlier\n");
  buildRelease({ releaseFile, sha256, out });
  assert.equal(existsSync(join(out, "plugin", ".claude", "gone")), false, "an earlier file is still in plugin/");
}));

test("the listed folders are the eight folders of the first build, until T3 decides the final list", () => {
  assert.deepEqual(CLAUDE_FOLDERS, ["agents", "skills", "rules", "docs", "scripts", "engines", "genres", "hooks"]);
});

test("a maker reference is rewritten to the plugin variable, and a project reference is kept", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out });
  const text = readFileSync(join(out, "plugin", ".claude", "agents", "x.md"), "utf8");
  assert.ok(text.includes("Run `bash $GAME_STUDIOS_PLUGIN/.claude/scripts/run.sh`"), text);
  assert.ok(text.includes("keep `.claude/settings.local.json` local."), text);
}));

test("a Godot --script call names the plugin script, and keeps the project as the --path", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out });
  const text = readFileSync(join(out, "plugin", ".claude", "agents", "x.md"), "utf8");
  assert.ok(text.includes("godot --headless --path . -s $GAME_STUDIOS_PLUGIN/.claude/scripts/godot-parse-check.gd -- res://src/a.gd`"), text);
}));

test("an unclassified .claude/ reference refuses the build, names the file, the line and the path, and writes no file", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { ".claude/rules/r.md": { content: "rule\n\nRead `.claude/unknown/q.md` first.\n", mode: 0o644 } },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out }), /\.claude\/rules\/r\.md:3: unclassified path \.claude\/unknown\/q\.md/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a rule whose count differs from the release refuses the build and names the rule", () => withBuild(({ work, out }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  const config = JSON.parse(readFileSync(join(ROOT, "scripts", "paths.json"), "utf8"));
  const rules = config.rules.map((rule) => (rule.folder === "rules" && rule.kind === "maker" ? { ...rule, count: 999 } : rule));
  assert.throws(() => buildRelease({ releaseFile, sha256, out, config: { ...config, rules }, verifyCounts: true }), /rule rules: paths\.json counts 999, the release holds \d+/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));
