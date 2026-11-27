#!/usr/bin/env node
// Builds the maker folder of the game-studios group from the Donchitos/Claude-Code-Game-Studios release file pinned in
// release/upstream.json (docs/group.md#maker-folder):
//   plugin/.claude/<folder>/   each folder of CLAUDE_FOLDERS of the release .claude/, copied with every file and its mode
//   plugin/LICENSE             the license of the release file, copied with its mode
// The release file must equal its sha256 pin before anything is extracted. Every check runs before the first write, so a refused
// build writes no file. The build reads no other network address, except the pinned url when no release file is given.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// The folders of the release .claude/ that the maker folder carries. This list is provisional: checklist T3 decides the final list
// from the release texts, and this constant is the only place where it is changed.
export const CLAUDE_FOLDERS = ["agents", "skills", "rules", "docs", "scripts", "engines", "genres", "hooks"];

// buildRelease checks the release file, then writes plugin/ under out. A release file whose sha256 differs from sha256 is refused
// with the file, the pinned value and the found value; a release file that lacks LICENSE or one of CLAUDE_FOLDERS is refused by name.
export function buildRelease({ releaseFile, sha256, out }) {
  const digest = createHash("sha256").update(readFileSync(releaseFile)).digest("hex");
  if (digest !== sha256) throw new Error(`release file sha256 ${digest} does not match the pinned ${sha256}: ${releaseFile}`);

  const work = mkdtempSync(join(tmpdir(), "game-studios-release-"));
  try {
    execFileSync("tar", ["-xzpf", releaseFile, "-C", work]);
    const top = readdirSync(work);
    if (top.length !== 1) throw new Error(`release file must hold one top folder, found: ${top.join(", ")}: ${releaseFile}`);
    const source = join(work, top[0]);
    if (!existsSync(join(source, "LICENSE"))) throw new Error(`release file holds no LICENSE at its top: ${releaseFile}`);
    for (const folder of CLAUDE_FOLDERS) {
      const path = join(source, ".claude", folder);
      if (!existsSync(path) || !statSync(path).isDirectory()) throw new Error(`release file holds no .claude/${folder} folder: ${releaseFile}`);
    }

    // The folders of an earlier build are removed after every check passed, so no file of an earlier build stays.
    const maker = join(out, "plugin");
    rmSync(maker, { recursive: true, force: true });
    for (const folder of CLAUDE_FOLDERS) {
      cpSync(join(source, ".claude", folder), join(maker, ".claude", folder), { recursive: true, verbatimSymlinks: true });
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
    buildRelease({ releaseFile: resolve(args.file), sha256: pin.sha256, out: ROOT });
    return;
  }
  const response = await fetch(pin.url);
  if (!response.ok) throw new Error(`fetch ${pin.url}: HTTP ${response.status}`);
  // The fetched release file is removed after the build, on every path.
  const folder = mkdtempSync(join(tmpdir(), "game-studios-release-file-"));
  try {
    const releaseFile = join(folder, basename(pin.url));
    writeFileSync(releaseFile, Buffer.from(await response.arrayBuffer()));
    buildRelease({ releaseFile, sha256: pin.sha256, out: ROOT });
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
