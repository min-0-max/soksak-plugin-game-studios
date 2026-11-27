// Checks the content of the built plugin that the patches of release/patches/ change: no agent holds a memory field, the group rules
// name the notes folder of each soul, and no released text asks to write CLAUDE.md or .gitignore or redirects into them. It reads the
// folders that `make build` writes, so it runs after the build.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "plugin");

// listFiles returns every file under folder, relative to it, with a slash between the parts.
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(folder, path) : [path];
  });
}

// frontmatterOf returns the lines between the first two --- lines of an agent file.
function frontmatterOf(text) {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  return match ? match[1].split("\n") : [];
}

test("no agent file of the built plugin holds a memory field, so no agent writes memory into the project or the home folder", () => {
  const agents = listFiles(join(PLUGIN, ".claude", "agents")).filter((rel) => rel.endsWith(".md"));
  assert.ok(agents.length >= 17, `found ${agents.length} agent files`);
  const named = agents.filter((rel) => frontmatterOf(readFileSync(join(PLUGIN, ".claude", "agents", rel), "utf8")).some((line) => /^memory:/.test(line)));
  assert.deepEqual(named, []);
});

test("the rules of group() tell the souls to keep their notes under .game-studios/memory/<agent>/", async () => {
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  assert.ok(group().rules.join("\n").includes(".game-studios/memory/<agent>/"), group().rules.join("\n"));
});

test("no built file asks to write CLAUDE.md or .gitignore, or redirects or moves a file into them", () => {
  // An ask names the file as its target; prose that quotes the Collaboration Protocol has no "May I" before the file name.
  const askPattern = /May I[^?\n]*(CLAUDE\.md|\.gitignore)/;
  // A shell redirect or move names the file as its target word; markdown and comments quote the file name after other text.
  const redirectPattern = /(\s>>?\s*|\bmv\s+\S+\s+)\S*(CLAUDE\.md|\.gitignore)/;
  const named = [];
  for (const rel of listFiles(PLUGIN)) {
    if (!/\.(md|sh)$/.test(rel)) continue;
    const shell = rel.endsWith(".sh");
    readFileSync(join(PLUGIN, rel), "utf8").split("\n").forEach((line, index) => {
      if (askPattern.test(line) || (shell && redirectPattern.test(line))) named.push(`${rel}:${index + 1}: ${line.trim().slice(0, 140)}`);
    });
  }
  assert.deepEqual(named, []);
});

test("the built write guard exempts the notes folder .game-studios/memory/ and no .claude/agent-memory path", () => {
  const guard = readFileSync(join(PLUGIN, ".claude", "scripts", "write-guard.sh"), "utf8");
  assert.ok(guard.includes(".game-studios/memory/*"), "write-guard.sh does not exempt .game-studios/memory/*");
  assert.equal(guard.includes(".claude/agent-memory"), false, "write-guard.sh still names .claude/agent-memory");
});

test("the built agent-memory rule names the notes folder .game-studios/memory/<agent>/ and not .claude/agent-memory/", () => {
  const rule = readFileSync(join(PLUGIN, ".claude", "rules", "agent-memory.md"), "utf8");
  assert.ok(rule.includes(".game-studios/memory/**"), "the rule does not name .game-studios/memory/**");
  assert.equal(rule.includes(".claude/agent-memory"), false, "the rule still names .claude/agent-memory");
});
