#!/usr/bin/env node
// Builds the maker folder of the game-studios group from the Donchitos/Claude-Code-Game-Studios release file pinned in
// release/upstream.json (docs/group.md#maker-folder):
//   plugin/.claude/<folder>/   each maker folder of scripts/paths.json, copied with every file and its mode, and its maker references
//                              rewritten to $GAME_STUDIOS_PLUGIN/.claude/ (docs/group.md#project-relative-paths)
//   plugin/LICENSE             the license of the release file, copied with its mode
// The release file must equal its sha256 pin before anything is extracted. Every check runs before the first write, so a refused
// build writes no file. A .claude/ reference that no rule classifies, and a rule whose count differs from the release, refuse the
// build. The build reads no other network address, except the pinned url when no release file is given.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyText, makerFolders, readRules, rewriteText, ruleLabel } from "./paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// The folders of the release .claude/ that the maker folder carries: the maker rules of scripts/paths.json, in their order.
export const CLAUDE_FOLDERS = makerFolders(readRules());

// listFiles returns every file under folder, relative to it, with a slash between the parts.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  });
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

// buildRelease checks the release file and its path rules, then writes plugin/ under out. A release file whose sha256 differs from
// sha256 is refused with the file, the pinned value and the found value; a release file that lacks LICENSE, CLAUDE.md or one of
// CLAUDE_FOLDERS is refused by name; a reference that no rule classifies is refused with its file, line and path. verifyCounts
// checks the count of each rule against the release; only the pinned release has the counts of paths.json, so the entry point sets it.
export function buildRelease({ releaseFile, sha256, out, config = readRules(), verifyCounts = false }) {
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

    const { references, errors, counts } = scanReferences(source, config);
    if (errors.length > 0) throw new Error(`${errors.join("\n")}\nrelease file: ${releaseFile}`);
    if (verifyCounts) {
      const mismatches = config.rules
        .map((rule, index) => (counts[index] === rule.count ? null : `rule ${ruleLabel(rule)}: paths.json counts ${rule.count}, the release holds ${counts[index]}`))
        .filter((line) => line !== null);
      if (mismatches.length > 0) throw new Error(`${mismatches.join("\n")}\nrelease file: ${releaseFile}`);
    }

    // The folders of an earlier build are removed after every check passed, so no file of an earlier build stays.
    const maker = join(out, "plugin");
    rmSync(maker, { recursive: true, force: true });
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
    mkdirSync(maker, { recursive: true });
    cpSync(join(source, "LICENSE"), join(maker, "LICENSE"));
  } finally {
    rmSync(work, { recursive: true, force: true });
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
