#!/usr/bin/env node
// Builds the maker folder of the game-studios group from the Donchitos/Claude-Code-Game-Studios release file pinned in
// release/upstream.json (docs/group.md#maker-folder):
//   plugin/.claude/<folder>/   each maker folder of scripts/paths.json, copied with every file and its mode, and its maker references
//                              rewritten to $GAME_STUDIOS_PLUGIN/.claude/ (docs/group.md#project-relative-paths)
//   plugin/hooks/hooks.json    the hooks of the release .claude/settings.json, each command naming ${CLAUDE_PLUGIN_ROOT}
//   plugin/.claude/agents/game-studios/director.md
//                              the release CLAUDE.md with each import line replaced by its file (docs/group.md#souls)
//   plugin/LICENSE             the license of the release file, copied with its mode
//   maker/game-studios.js      the group object of src/group.js, copied unchanged after the agent files of the release are checked
// The release file must equal its sha256 pin before anything is extracted. Every check runs before the first write, so a refused
// build writes no file. A .claude/ reference that no rule classifies, and a rule whose count differs from the release, refuse the
// build. The build reads no other network address, except the pinned url when no release file is given.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyText, makerFolders, readRules, relocateText, rewriteText, ruleLabel } from "./paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// The patches of the release: release/patches/*.patch, applied in name order to the extracted release before anything is read from it.
const PATCH_DIR = join(ROOT, "release", "patches");
// The folders of the release .claude/ that the maker folder carries: the maker rules of scripts/paths.json, in their order.
export const CLAUDE_FOLDERS = makerFolders(readRules());

// listFiles returns every file under folder, relative to it, with a slash between the parts.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  });
}

// The hooks of the release settings run from the project; the plugin registers them through ${CLAUDE_PLUGIN_ROOT}.
const HOOK_FOLDER = ".claude/hooks/";
const HOOK_FROM = `$CLAUDE_PROJECT_DIR/${HOOK_FOLDER}`;
const HOOK_TO = `\${CLAUDE_PLUGIN_ROOT}/${HOOK_FOLDER}`;

// The group object of the group module, and the frontmatter description of the director soul that the build writes.
const GROUP_FILE = join(ROOT, "src", "group.js");
const DIRECTOR_DESCRIPTION = "The studio director: the release CLAUDE.md with its imports resolved.";

// hooksOf returns the hooks object of the release settings, with each command naming the plugin root instead of the project folder.
// A command that names the project variable outside .claude/hooks/, or a hook file that the release does not hold, is refused.
export function hooksOf(source, releaseFile) {
  const settingsFile = join(source, ".claude", "settings.json");
  if (!existsSync(settingsFile)) throw new Error(`release file holds no .claude/settings.json: ${releaseFile}`);
  let settings;
  try {
    settings = JSON.parse(readFileSync(settingsFile, "utf8"));
  } catch (error) {
    throw new Error(`release .claude/settings.json is not JSON: ${error.message}: ${releaseFile}`);
  }
  if (typeof settings.hooks !== "object" || settings.hooks === null) throw new Error(`release .claude/settings.json holds no hooks object: ${releaseFile}`);
  const hooks = {};
  for (const [event, groups] of Object.entries(settings.hooks)) {
    hooks[event] = groups.map((group) => ({
      ...group,
      hooks: group.hooks.map((item) => {
        if (typeof item.command !== "string") throw new Error(`${event}: hook command is not a string: ${releaseFile}`);
        const command = item.command.replaceAll(HOOK_FROM, HOOK_TO);
        if (command.includes("$CLAUDE_PROJECT_DIR")) throw new Error(`${event}: command names $CLAUDE_PROJECT_DIR outside .claude/hooks/: ${item.command}`);
        for (const [, name] of item.command.matchAll(/\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/([^"\s;]+)/g)) {
          if (name.includes("/")) throw new Error(`${event}: ${HOOK_FOLDER}${name} is not a file directly in the hooks folder`);
          if (!existsSync(join(source, HOOK_FOLDER, name))) throw new Error(`${event}: ${HOOK_FOLDER}${name} is not in the release file: ${releaseFile}`);
        }
        return { ...item, command };
      }),
    }));
  }
  return hooks;
}

// scanReferences classifies the .claude/ references of the release text files: every file of .claude/ and the top-level CLAUDE.md.
// It returns the references of each file, the errors of the references that no rule matches, and the count of each rule.
function scanReferences(source, config) {
  const references = new Map();
  const errors = [];
  const counts = config.rules.map(() => 0);
  const files = [...listFiles(join(source, ".claude")).map((path) => `.claude/${path}`), "CLAUDE.md"];
  for (const rel of files) {
    const bytes = readFileSync(join(source, rel));
    if (bytes.includes(0)) continue;
    const result = classifyText(rel, bytes.toString("utf8"), config);
    errors.push(...result.errors);
    for (const occurrence of result.occurrences) counts[occurrence.ruleIndex] += 1;
    if (result.occurrences.length > 0) references.set(rel, result.occurrences);
  }
  return { references, errors, counts };
}

// rewriteOf returns text with the maker references of its file rewritten; a reference that no rule classifies refuses the build.
function rewriteOf(rel, text, config, releaseFile) {
  const result = classifyText(rel, text, config);
  if (result.errors.length > 0) throw new Error(`${result.errors.join("\n")}\nrelease file: ${releaseFile}`);
  return rewriteText(text, result.occurrences, config.rewrittenPrefix);
}

// soulsOf returns the agent names of the souls that the group source lists, one per "path" of an agent file. The source imports nothing.
function soulsOf(groupFile) {
  const text = readFileSync(groupFile, "utf8");
  if (/^\s*import\s/m.test(text)) throw new Error(`group source imports a module; it must import nothing: ${groupFile}`);
  return [...text.matchAll(/"path": "\.claude\/agents\/([^"/]+)\.md"/g)].map((match) => match[1]);
}

// checkAgents refuses the release when an agent file has no name in its frontmatter, when an agent file is not a soul of the group
// source, or when a soul of the group source is not an agent file of the release. Every problem is named with its file.
function checkAgents(source, souls, releaseFile, groupFile) {
  const problems = [];
  const files = listFiles(join(source, ".claude", "agents"));
  for (const file of files) {
    const text = readFileSync(join(source, ".claude", "agents", file), "utf8");
    const frontmatter = /^---\n([\s\S]*?)\n---/.exec(text);
    const name = frontmatter ? /^name:[ \t]*(\S.*?)[ \t]*$/m.exec(frontmatter[1]) : null;
    if (!name) problems.push(`.claude/agents/${file} has no name in its frontmatter: ${releaseFile}`);
    const soul = file.endsWith(".md") ? file.slice(0, -3) : file;
    if (!souls.includes(soul)) problems.push(`agent file .claude/agents/${file} is not a soul of the group source: ${groupFile}`);
  }
  for (const soul of souls) {
    if (!files.includes(`${soul}.md`)) problems.push(`soul ${soul} of the group source is not in the release file: ${releaseFile}`);
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
}

// directorText returns the release CLAUDE.md with each import line (a line that begins with @) replaced by the text of the file it
// names, each file with its maker references rewritten. An import that the release does not hold, and an import inside an imported
// file, refuse the build.
function directorText(source, config, releaseFile) {
  const pieces = [];
  let block = [];
  const flush = () => {
    if (block.length === 0) return;
    pieces.push(rewriteOf("CLAUDE.md", block.join("\n"), config, releaseFile));
    block = [];
  };
  for (const line of readFileSync(join(source, "CLAUDE.md"), "utf8").split("\n")) {
    const match = /^@(\S+)$/.exec(line);
    if (!match) {
      block.push(line);
      continue;
    }
    flush();
    const rel = match[1];
    if (!existsSync(join(source, rel)) || !statSync(join(source, rel)).isFile()) throw new Error(`import ${rel} of CLAUDE.md is not in the release file: ${releaseFile}`);
    const text = readFileSync(join(source, rel), "utf8");
    if (/^@/m.test(text)) throw new Error(`${rel} holds an import; nested imports are refused: ${releaseFile}`);
    pieces.push(rewriteOf(rel, text.replace(/\n$/, ""), config, releaseFile));
  }
  flush();
  return pieces.join("\n");
}

// buildRelease checks the release file and its path rules, then writes plugin/ under out. A release file whose sha256 differs from
// sha256 is refused with the file, the pinned value and the found value; a release file that lacks LICENSE, CLAUDE.md or one of
// CLAUDE_FOLDERS is refused by name; a reference that no rule classifies is refused with its file, line and path. verifyCounts
// checks the count of each rule against the release; only the pinned release has the counts of paths.json, so the entry point sets it.
export function buildRelease({ releaseFile, sha256, out, config = readRules(), verifyCounts = false, groupFile = GROUP_FILE, patchDir = PATCH_DIR }) {
  const digest = createHash("sha256").update(readFileSync(releaseFile)).digest("hex");
  if (digest !== sha256) throw new Error(`release file sha256 ${digest} does not match the pinned ${sha256}: ${releaseFile}`);

  const work = mkdtempSync(join(tmpdir(), "game-studios-release-"));
  try {
    execFileSync("tar", ["-xzpf", releaseFile, "-C", work]);
    const top = readdirSync(work);
    if (top.length !== 1) throw new Error(`release file must hold one top folder, found: ${top.join(", ")}: ${releaseFile}`);
    const source = join(work, top[0]);
    if (!existsSync(join(source, "LICENSE"))) throw new Error(`release file holds no LICENSE at its top: ${releaseFile}`);
    if (!existsSync(join(source, "CLAUDE.md"))) throw new Error(`release file holds no CLAUDE.md at its top: ${releaseFile}`);
    for (const folder of CLAUDE_FOLDERS) {
      const path = join(source, ".claude", folder);
      if (!existsSync(path) || !statSync(path).isDirectory()) throw new Error(`release file holds no .claude/${folder} folder: ${releaseFile}`);
    }

    applyPatches(source, patchDir);
    relocateSource(source, config);
    const hooks = hooksOf(source, releaseFile);
    const { references, errors, counts } = scanReferences(source, config);
    if (errors.length > 0) throw new Error(`${errors.join("\n")}\nrelease file: ${releaseFile}`);
    if (verifyCounts) {
      const mismatches = config.rules
        .map((rule, index) => (counts[index] === rule.count ? null : `rule ${ruleLabel(rule)}: paths.json counts ${rule.count}, the release holds ${counts[index]}`))
        .filter((line) => line !== null);
      if (mismatches.length > 0) throw new Error(`${mismatches.join("\n")}\nrelease file: ${releaseFile}`);
    }

    const souls = soulsOf(groupFile);
    checkAgents(source, souls, releaseFile, groupFile);
    const director = `---\nname: director\ndescription: ${DIRECTOR_DESCRIPTION}\n---\n${directorText(source, config, releaseFile)}`;
    const group = readFileSync(groupFile, "utf8");

    // The folders of an earlier build are removed after every check passed, so no file of an earlier build stays.
    const maker = join(out, "plugin");
    rmSync(maker, { recursive: true, force: true });
    rmSync(join(out, "maker"), { recursive: true, force: true });
    for (const folder of CLAUDE_FOLDERS) {
      cpSync(join(source, ".claude", folder), join(maker, ".claude", folder), { recursive: true, verbatimSymlinks: true });
    }
    // A maker reference is rewritten in the copied files only; CLAUDE.md is not copied, and its @ imports are resolved by the director build.
    for (const [rel, occurrences] of references) {
      if (!CLAUDE_FOLDERS.includes(rel.split("/")[1])) continue;
      const target = join(maker, rel);
      const text = readFileSync(target, "utf8");
      const rewritten = rewriteText(text, occurrences, config.rewrittenPrefix);
      if (rewritten !== text) writeFileSync(target, rewritten);
    }
    mkdirSync(join(maker, "hooks"), { recursive: true });
    writeFileSync(join(maker, "hooks", "hooks.json"), `${JSON.stringify({ hooks }, null, 2)}\n`);
    mkdirSync(maker, { recursive: true });
    cpSync(join(source, "LICENSE"), join(maker, "LICENSE"));
    mkdirSync(join(maker, ".claude", "agents", "game-studios"), { recursive: true });
    writeFileSync(join(maker, ".claude", "agents", "game-studios", "director.md"), director);
    mkdirSync(join(out, "maker"), { recursive: true });
    writeFileSync(join(out, "maker", "game-studios.js"), group);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// relocateSource rewrites the project-file and technical-preferences names of the release text files (the relocations of
// scripts/paths.json), so that the classification and the copy see the relocated names.
function relocateSource(source, config) {
  const files = [...listFiles(join(source, ".claude")).map((path) => `.claude/${path}`), "CLAUDE.md"];
  for (const rel of files) {
    const file = join(source, rel);
    const bytes = readFileSync(file);
    if (bytes.includes(0)) continue;
    const text = bytes.toString("utf8");
    const relocated = relocateText(text, config.relocations);
    if (relocated !== text) writeFileSync(file, relocated);
  }
}

// applyPatches applies each patch of patchDir to the extracted release. Each patch is checked with git apply --check before it is applied,
// so a patch that does not apply refuses the build and names the patch; a patch that applies after an earlier one sees the earlier change.
function applyPatches(source, patchDir) {
  if (!existsSync(patchDir)) return;
  const patches = readdirSync(patchDir).filter((name) => name.endsWith(".patch")).sort();
  for (const name of patches) {
    const patch = join(patchDir, name);
    try {
      execFileSync("git", ["apply", "--check", patch], { cwd: source, stdio: ["ignore", "pipe", "pipe"] });
      execFileSync("git", ["apply", patch], { cwd: source, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      throw new Error(`${patch}: the patch does not apply to the pinned release: ${String(error.stderr ?? error.message).trim()}`);
    }
  }
}

function parseArgs(argv) {
  const usage = "usage: build-release.mjs [--file <release file>]";
  if (argv.length === 0) return {};
  if (argv.length !== 2 || argv[0] !== "--file") throw new Error(usage);
  return { file: argv[1] };
}

async function main(argv) {
  const args = parseArgs(argv);
  const pin = JSON.parse(readFileSync(join(ROOT, "release", "upstream.json"), "utf8"));
  if (args.file !== undefined) {
    buildRelease({ releaseFile: resolve(args.file), sha256: pin.sha256, out: ROOT, verifyCounts: true });
    return;
  }
  const response = await fetch(pin.url);
  if (!response.ok) throw new Error(`fetch ${pin.url}: HTTP ${response.status}`);
  // The fetched release file is removed after the build, on every path.
  const folder = mkdtempSync(join(tmpdir(), "game-studios-release-file-"));
  try {
    const releaseFile = join(folder, basename(pin.url));
    writeFileSync(releaseFile, Buffer.from(await response.arrayBuffer()));
    buildRelease({ releaseFile, sha256: pin.sha256, out: ROOT, verifyCounts: true });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
