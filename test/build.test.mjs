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

// The settings of the fixture release: a statusLine, which the hooks build does not read, and three hook events of the release.
const hook = (file, extra = {}) => ({ type: "command", command: `echo \`# <#\` >/dev/null; bash "$CLAUDE_PROJECT_DIR/.claude/hooks/${file}"; exit $? #> ; exit 0`, ...extra });
const SETTINGS = JSON.stringify({
  statusLine: { type: "command", command: 'bash "$CLAUDE_PROJECT_DIR/.claude/statusline.sh"' },
  hooks: {
    SessionStart: [{ matcher: "", hooks: [hook("session-start.sh", { timeout: 10 })] }],
    PreToolUse: [{ matcher: "Bash|PowerShell", hooks: [hook("validate-commit.sh", { timeout: 10 })] }],
    Stop: [{ matcher: "", hooks: [hook("session-stop.sh", { timeout: 10, async: true })] }],
  },
}, null, 2) + "\n";

// The files of the fixture release, relative to its top folder, with their modes. The folders of CLAUDE_FOLDERS hold one file each;
// unlisted/, settings.json and README.md are outside the copy list and must not be copied.
const FIXTURE = {
  ".claude/agents/x.md": { content: "---\nname: x\ndescription: Fixture agent.\n---\nRun `bash .claude/scripts/run.sh` and keep `.claude/settings.local.json` local.\nCheck with `godot --headless --path . -s res://.claude/scripts/godot-parse-check.gd -- res://src/a.gd`.\n", mode: 0o600 },
  ".claude/settings.json": { content: SETTINGS, mode: 0o644 },
  ".claude/hooks/session-start.sh": { content: "#!/bin/sh\n", mode: 0o755 },
  ".claude/hooks/validate-commit.sh": { content: "#!/bin/sh\n", mode: 0o755 },
  ".claude/hooks/session-stop.sh": { content: "#!/bin/sh\n", mode: 0o755 },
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

// The group source of the fixture: the soul x of the fixture release, and the director that the build writes.
const GROUP_FIXTURE = `export function group() {
  return {
    agents: [
      { "name": "director", "path": ".claude/agents/game-studios/director.md" },
      { "name": "x", "path": ".claude/agents/x.md" },
    ],
  };
}
`;

// Runs one case in its own work folder; the build output is written under out, which the case does not create beforehand.
// The group source of the case is written in the work folder and passed as groupFile.
async function withBuild(run) {
  const work = mkdtempSync(join(tmpdir(), "game-studios-release-test-"));
  try {
    const groupFile = join(work, "group.js");
    writeFileSync(groupFile, GROUP_FIXTURE);
    const patchDir = join(work, "patches");
    mkdirSync(patchDir);
    await run({ work, out: join(work, "out"), groupFile, patchDir });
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

test("a patch of release/patches that applies changes the copied file of the release", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  writeFileSync(join(patchDir, "rule.patch"), [
    "diff --git a/.claude/rules/r.md b/.claude/rules/r.md",
    "--- a/.claude/rules/r.md",
    "+++ b/.claude/rules/r.md",
    "@@ -1 +1 @@",
    "-rule",
    "+patched rule",
    "",
  ].join("\n"));
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  assert.equal(readFileSync(join(out, "plugin", ".claude", "rules", "r.md"), "utf8"), "patched rule\n");
}));

test("a patch that does not apply to the release refuses the build and names the patch", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  writeFileSync(join(patchDir, "stale.patch"), [
    "diff --git a/.claude/rules/r.md b/.claude/rules/r.md",
    "--- a/.claude/rules/r.md",
    "+++ b/.claude/rules/r.md",
    "@@ -1 +1 @@",
    "-not in the release",
    "+patched rule",
    "",
  ].join("\n"));
  let error;
  try {
    buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  } catch (caught) {
    error = caught;
  }
  assert.ok(error, "a patch that does not apply was accepted");
  assert.ok(error.message.includes("stale.patch"), `the error does not name the patch: ${error.message}`);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a release file whose sha256 differs from the pin is refused, names the file and both digests, and writes no file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile } = releaseFileOf(work);
  const pinned = "0".repeat(64);
  let error;
  try {
    buildRelease({ releaseFile, sha256: pinned, out, groupFile, patchDir });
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

test("a correct release file copies the listed folders of .claude/ and LICENSE, keeps the modes, and copies no other file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });

  const expected = [
    ".claude/agents/x.md",
    ".claude/skills/s/SKILL.md",
    ".claude/rules/r.md",
    ".claude/docs/d.md",
    ".claude/scripts/run.sh",
    ".claude/engines/e.md",
    ".claude/genres/g.md",
    ".claude/hooks/h.sh",
    ".claude/hooks/session-start.sh",
    ".claude/hooks/validate-commit.sh",
    ".claude/hooks/session-stop.sh",
    ".claude/agents/game-studios/director.md",
    "hooks/hooks.json",
    "LICENSE",
  ];
  assert.deepEqual(listFiles(join(out, "plugin")).sort(), expected.sort());
  assert.equal(readFileSync(join(out, "plugin", "LICENSE"), "utf8"), FIXTURE.LICENSE.content);

  // hooks/hooks.json and the director are generated, not copied: the hooks and director tests below check their content.
  for (const path of expected.filter((item) => item !== "hooks/hooks.json" && item !== ".claude/agents/game-studios/director.md")) {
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

test("a release file without one of the listed folders is refused, names the folder, and writes no file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, { omit: ["engines"] });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /holds no \.claude\/engines folder/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("the build removes the plugin folder of an earlier build, so no stale file stays", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  mkdirSync(join(out, "plugin", ".claude", "gone"), { recursive: true });
  writeFileSync(join(out, "plugin", ".claude", "gone", "old.md"), "earlier\n");
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  assert.equal(existsSync(join(out, "plugin", ".claude", "gone")), false, "an earlier file is still in plugin/");
}));

test("the listed folders are the eight folders of the first build, until T3 decides the final list", () => {
  assert.deepEqual(CLAUDE_FOLDERS, ["agents", "skills", "rules", "docs", "scripts", "engines", "genres", "hooks"]);
});

test("a maker reference is rewritten to the plugin variable, and a project reference is kept", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  const text = readFileSync(join(out, "plugin", ".claude", "agents", "x.md"), "utf8");
  assert.ok(text.includes("Run `bash $GAME_STUDIOS_PLUGIN/.claude/scripts/run.sh`"), text);
  assert.ok(text.includes("keep `.claude/settings.local.json` local."), text);
}));

test("a Godot --script call names the plugin script, and keeps the project as the --path", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  const text = readFileSync(join(out, "plugin", ".claude", "agents", "x.md"), "utf8");
  assert.ok(text.includes("godot --headless --path . -s $GAME_STUDIOS_PLUGIN/.claude/scripts/godot-parse-check.gd -- res://src/a.gd`"), text);
}));

test("an unclassified .claude/ reference refuses the build, names the file, the line and the path, and writes no file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { ".claude/rules/r.md": { content: "rule\n\nRead `.claude/unknown/q.md` first.\n", mode: 0o644 } },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /\.claude\/rules\/r\.md:3: unclassified path \.claude\/unknown\/q\.md/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a rule whose count differs from the release refuses the build and names the rule", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  const config = JSON.parse(readFileSync(join(ROOT, "scripts", "paths.json"), "utf8"));
  const rules = config.rules.map((rule) => (rule.folder === "rules" && rule.kind === "maker" ? { ...rule, count: 999 } : rule));
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir, config: { ...config, rules }, verifyCounts: true }), /rule rules: paths\.json counts 999, the release holds \d+/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("the build writes hooks.json with the events, matchers and commands of the release settings, naming the plugin root", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  const written = JSON.parse(readFileSync(join(out, "plugin", "hooks", "hooks.json"), "utf8"));
  const settings = JSON.parse(SETTINGS);
  assert.deepEqual(Object.keys(written.hooks), Object.keys(settings.hooks));
  for (const [event, groups] of Object.entries(settings.hooks)) {
    assert.equal(written.hooks[event].length, groups.length, `${event} groups`);
    groups.forEach((group, index) => {
      const expected = {
        ...group,
        hooks: group.hooks.map((item) => ({ ...item, command: item.command.replaceAll("$CLAUDE_PROJECT_DIR/.claude/hooks/", "${CLAUDE_PLUGIN_ROOT}/.claude/hooks/") })),
      };
      assert.deepEqual(written.hooks[event][index], expected, `${event} group ${index}`);
    });
  }
  assert.equal(written.hooks.Stop[0].hooks[0].command, 'echo `# <#` >/dev/null; bash "${CLAUDE_PLUGIN_ROOT}/.claude/hooks/session-stop.sh"; exit $? #> ; exit 0');
}));

test("a hook command that names a project variable outside .claude/hooks/ refuses the build and writes no file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const settings = SETTINGS.replace("/.claude/hooks/validate-commit.sh", "/scripts/validate-commit.sh");
  const { releaseFile, sha256 } = releaseFileOf(work, { files: { ".claude/settings.json": { content: settings, mode: 0o644 } } });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /PreToolUse: command names \$CLAUDE_PROJECT_DIR outside \.claude\/hooks\//);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a hook command that names a file the release does not hold refuses the build and names the file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const settings = SETTINGS.replace("session-stop.sh", "missing-stop.sh");
  const { releaseFile, sha256 } = releaseFileOf(work, { files: { ".claude/settings.json": { content: settings, mode: 0o644 } } });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /Stop: \.claude\/hooks\/missing-stop\.sh is not in the release/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("the build writes the director from CLAUDE.md, with each import line replaced by its file and the path rule applied", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { "CLAUDE.md": { content: "# fixture master\n@.claude/docs/d.md\nRead `.claude/rules/r.md` first.\n", mode: 0o644 } },
  });
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  const director = readFileSync(join(out, "plugin", ".claude", "agents", "game-studios", "director.md"), "utf8");
  assert.ok(director.startsWith("---\nname: director\n"), director);
  assert.ok(director.includes("\n# fixture master\ndoc\n"), director);
  assert.ok(director.includes("Read `$GAME_STUDIOS_PLUGIN/.claude/rules/r.md` first."), director);
  assert.equal(director.split("\n").some((line) => line.startsWith("@")), false, director);
}));

test("the build copies the group source to maker/game-studios.js unchanged", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  assert.equal(readFileSync(join(out, "maker", "game-studios.js"), "utf8"), GROUP_FIXTURE);
}));

test("an agent file without a name in its frontmatter refuses the build and names the file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { ".claude/agents/x.md": { content: "---\ndescription: No name.\n---\n", mode: 0o600 } },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /\.claude\/agents\/x\.md has no name in its frontmatter/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("an import that the release does not hold refuses the build and names the import", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { "CLAUDE.md": { content: "@.claude/docs/missing.md\n", mode: 0o644 } },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /import \.claude\/docs\/missing\.md of CLAUDE\.md is not in the release file/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("an import inside an imported file refuses the build and names that file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: {
      "CLAUDE.md": { content: "@.claude/docs/d.md\n", mode: 0o644 },
      ".claude/docs/d.md": { content: "doc\n@.claude/docs/e.md\n", mode: 0o644 },
    },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /\.claude\/docs\/d\.md holds an import; nested imports are refused/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("an agent file that the group source does not list as a soul refuses the build and names the file", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { ".claude/agents/new.md": { content: "---\nname: new\ndescription: New.\n---\n", mode: 0o600 } },
  });
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /agent file \.claude\/agents\/new\.md is not a soul of the group source/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

test("a soul of the group source that the release does not hold refuses the build and names the soul", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work);
  writeFileSync(groupFile, GROUP_FIXTURE.replace("    ],", '      { "name": "y", "path": ".claude/agents/y.md" },\n    ],'));
  assert.throws(() => buildRelease({ releaseFile, sha256, out, groupFile, patchDir }), /soul y of the group source is not in the release file/);
  assert.equal(existsSync(join(out, "plugin")), false, "a refused build wrote plugin/");
}));

// The web scaffold texts that release/patches/ corrects, read from the built output of the pinned release (pnpm test builds it first).
// Each case names the new sentence that the built file holds and the old sentence that it must not hold.
test("the built web scaffold and CI texts name PAGE_SHOT_BROWSER, and none names a page-shot.sh of the project", () => {
  const built = (rel) => {
    const path = join(ROOT, "plugin", rel);
    if (!existsSync(path)) throw new Error(`${path} is missing: run make build first`);
    return readFileSync(path, "utf8");
  };
  const cases = [
    [".claude/engines/web/scaffold/playwright.config.ts", "if (process.env.PAGE_SHOT_BROWSER) return process.env.PAGE_SHOT_BROWSER;", "const script = '.claude/scripts/page-shot.sh';"],
    [".claude/skills/test-setup/references/4-ci.md", "PAGE_SHOT_BROWSER: /usr/bin/google-chrome", "`.claude/` must be in the repository"],
    [".claude/scripts/test-scaffold.sh", "that `PAGE_SHOT_BROWSER` names, or, in a session", "the one every check uses"],
    [".claude/engines/web/README.md", "the browser that `PAGE_SHOT_BROWSER` names", "the browser `page-shot.sh --which` prints"],
  ];
  for (const [rel, expected, stale] of cases) {
    const text = built(rel);
    assert.ok(text.includes(expected), `${rel} does not hold the sentence: ${expected}`);
    assert.ok(!text.includes(stale), `${rel} still holds the old sentence: ${stale}`);
  }
});

// The project file and the technical preferences of the project live in .game-studios/. A released text file that names the root
// project.yaml, or the .claude/docs/technical-preferences.md path, is rewritten by the relocation rule of scripts/paths.json.
const RELOCATED_FORMS = [
  "Read project.yaml, $_YH_ROOT/project.yaml, $CLAUDE_PROJECT_DIR/project.yaml and project.local.yaml.",
  "Keep .claude/docs/technical-preferences.md and docs/technical-preferences.md, and technical-preferences.md alone.",
  "printf 'stage_yaml\\tproject.yaml\\n' and project.yaml.grow and project.yaml-locked.",
].join("\n") + "\n";
const RELOCATED_TEXT = [
  "Read .game-studios/project.yaml, $_YH_ROOT/.game-studios/project.yaml, $CLAUDE_PROJECT_DIR/.game-studios/project.yaml and project.local.yaml.",
  "Keep .game-studios/technical-preferences.md and .game-studios/technical-preferences.md, and .game-studios/technical-preferences.md alone.",
  "printf 'stage_yaml\\t.game-studios/project.yaml\\n' and .game-studios/project.yaml.grow and .game-studios/project.yaml-locked.",
].join("\n") + "\n";

test("the build relocates project.yaml and technical-preferences.md into .game-studios/ in the released text", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: { ".claude/docs/d.md": { content: RELOCATED_FORMS, mode: 0o644 } },
  });
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  assert.equal(readFileSync(join(out, "plugin", ".claude", "docs", "d.md"), "utf8"), RELOCATED_TEXT);
}));

test("a built file names no project.yaml at the project root, and the director names none either", () => withBuild(({ work, out, groupFile, patchDir }) => {
  const { releaseFile, sha256 } = releaseFileOf(work, {
    files: {
      ".claude/docs/d.md": { content: RELOCATED_FORMS, mode: 0o644 },
      "CLAUDE.md": { content: "# fixture master\n@.claude/docs/d.md\nWrite the engine to project.yaml.\n", mode: 0o644 },
    },
  });
  buildRelease({ releaseFile, sha256, out, groupFile, patchDir });
  const rootForm = /(?<!\.game-studios\/)(?:(?<=[^A-Za-z0-9_.-])|(?<=\\[tn]))project\.yaml(?![A-Za-z0-9_])/;
  const built = [join(out, "plugin"), join(out, "maker")].flatMap((folder) => listFiles(folder).map((rel) => join(folder, rel)));
  const named = built.filter((file) => rootForm.test(readFileSync(file, "utf8")));
  assert.deepEqual(named, []);
  assert.ok(readFileSync(join(out, "plugin", ".claude", "agents", "game-studios", "director.md"), "utf8").includes("Write the engine to .game-studios/project.yaml."));
}));
