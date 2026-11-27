// Checks the project folders of the group (docs/group.md#project-folders): each folder names the line of the release file that
// writes it, that line of the built release contains the path, and the folders of the group object are the same set.
// It reads the folder that `make build` writes, so it runs after the build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "plugin");

// sectionOf returns the lines of the level-2 section with the heading, up to the next level-2 heading.
function sectionOf(text, heading) {
  const lines = text.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `docs/group.md has no "## ${heading}" section`);
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

// rowsOf returns the table rows of the section as [folder, writer, token] with the backticks removed.
function rowsOf(section) {
  return section
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim().replace(/^`|`$/g, "")))
    .map(([folder, writer, token]) => {
      const match = /^(.+):(\d+)$/.exec(writer);
      assert.ok(match, `the writer of ${folder} is not file:line: ${writer}`);
      return { folder, file: match[1], line: Number(match[2]), token };
    });
}

const group = () => readFileSync(join(ROOT, "docs", "group.md"), "utf8");
const rowsTable = () => rowsOf(sectionOf(group(), "Project folders"));

test("the project folders table lists every measured writer", () => {
  const rows = rowsTable();
  assert.ok(rows.length >= 11, `the table has ${rows.length} rows, expected at least 11`);
});

test("each writer line of the release contains the path it writes", () => {
  for (const row of rowsTable()) {
    const text = readFileSync(join(PLUGIN, row.file), "utf8").split("\n");
    assert.ok(row.line <= text.length, `${row.file} has no line ${row.line}`);
    assert.ok(
      text[row.line - 1].includes(row.token),
      `${row.file}:${row.line} does not contain ${row.token} for ${row.folder}`,
    );
  }
});

test("the folders of the group object are the folders of the table", () => {
  // The group object is the json block of its section; its folders are the listed folders.
  const section = sectionOf(group(), "Group object");
  const start = section.indexOf("```json");
  assert.notEqual(start, -1, "the group object has no json block");
  const end = section.indexOf("```", start + 1);
  const object = JSON.parse(section.slice(start + 1, end).join("\n"));
  assert.deepEqual([...object.folders].sort(), rowsTable().map((row) => row.folder).sort());
});
