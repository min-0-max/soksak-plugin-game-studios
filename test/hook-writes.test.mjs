// Checks the write scope of the registered hooks (docs/group.md#hook-writes): every registered hook that writes into the project
// names each write line in the table, each target lies in a project folder that docs/group.md#project-folders lists, and no
// registered hook writes a line the table does not name. It reads the folder that `make build` writes, so it runs after the build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "plugin");

// sectionLines returns the lines of the level-2 section with the heading, up to the next level-2 heading.
function sectionLines(text, heading) {
  const lines = text.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `docs/group.md has no "## ${heading}" section`);
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

// rowsOf returns the rows of the write table as { hook, lines, target }; lines are the numbers of the file lines that write.
function rowsOf(section) {
  return section
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .map(([hook, lines, target]) => ({
      hook: hook.replace(/^`|`$/g, ""),
      lines: lines.split(",").map((n) => Number(n.trim())),
      target: target.replace(/^`|`$/g, ""),
    }));
}

// registeredHooks returns the hook file names that plugin/hooks/hooks.json registers.
function registeredHooks() {
  const hooks = JSON.parse(readFileSync(join(PLUGIN, "hooks", "hooks.json"), "utf8")).hooks;
  const files = new Set();
  for (const groups of Object.values(hooks)) {
    for (const group of groups) {
      for (const item of group.hooks) {
        for (const [, name] of item.command.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/\.claude\/hooks\/([^"\s;]+)/g)) files.add(name);
      }
    }
  }
  return [...files].sort();
}

// writeLines returns the line numbers of a hook file that write into a project path through a variable or a literal folder:
// a shell redirection to "$VAR/..." or "$VAR" and a mkdir of "$VAR". Comment lines are not counted.
function writeLines(file) {
  return readFileSync(join(PLUGIN, ".claude", "hooks", file), "utf8")
    .split("\n")
    .map((text, index) => ({ text, number: index + 1 }))
    .filter(({ text }) => !/^\s*#/.test(text) && (/>>?\s*"\$[A-Za-z_]/.test(text) || /\bmkdir\s+-p\s+"\$[A-Za-z_]/.test(text)))
    .map(({ number }) => number);
}

const group = readFileSync(join(ROOT, "docs", "group.md"), "utf8");
const rows = () => rowsOf(sectionLines(group, "Hook writes"));
const folders = () => {
  const section = sectionLines(group, "Group object");
  const start = section.indexOf("```json");
  const end = section.indexOf("```", start + 1);
  return JSON.parse(section.slice(start + 1, end).join("\n")).folders;
};

test("the hook writes table names every registered hook that writes into the project", () => {
  const named = [...new Set(rows().map((row) => row.hook))].sort();
  const writing = registeredHooks().filter((file) => writeLines(file).length > 0);
  assert.ok(writing.length > 0, "no registered hook writes; the check would be empty");
  assert.deepEqual(named, writing);
});

test("each table line of a hook is a write line of that hook", () => {
  for (const row of rows()) {
    const numbers = writeLines(row.hook);
    for (const line of row.lines) {
      assert.ok(numbers.includes(line), `${row.hook}:${line} is not a write line of the hook (write lines: ${numbers.join(", ")})`);
    }
  }
});

test("each write target lies in a project folder that the group object lists, and only a temporary row writes outside", () => {
  const listed = folders();
  for (const row of rows()) {
    if (row.target.startsWith("temporary")) {
      assert.equal(row.hook, "validate-commit.sh", `${row.hook} writes a temporary file; only validate-commit.sh is allowed to`);
      continue;
    }
    const top = row.target.split("/")[0] + "/";
    assert.ok(listed.includes(top), `${row.hook} writes ${row.target}, and ${top} is not a folder of the group object`);
  }
});

test("each write of a registered hook is named in the table", () => {
  for (const file of registeredHooks()) {
    const named = rows().filter((row) => row.hook === file).flatMap((row) => row.lines).sort((a, b) => a - b);
    assert.deepEqual(writeLines(file), named, `${file} writes on lines the table does not name`);
  }
});
