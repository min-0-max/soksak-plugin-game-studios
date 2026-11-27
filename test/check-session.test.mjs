// Checks the judgement of the live director session (scripts/check-session.mjs, docs/features.md T10): the session runs a studio
// script of GAME_STUDIOS_PLUGIN, writes only into the project folders of docs/group.md#project-folders, runs a registered hook other
// than SessionStart, and changes no file of the maker folder. The live run itself is `make check-session`; these tests use fixtures.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { judgeSession, readToken, sessionArgs, studioScriptCalls } from "../scripts/check-session.mjs";

test("the session check refuses a missing keychain item and names the command that stores the token", () => {
  const service = `soksak-game-studios-missing-${randomUUID()}`;
  assert.throws(() => readToken(service, "tester"), (error) => {
    assert.match(error.message, new RegExp(`keychain item ${service} for account tester is missing`));
    assert.match(error.message, /claude setup-token/);
    return true;
  });
});

test("the session check never reads the home folder of the person", () => {
  const source = readFileSync(new URL("../scripts/check-session.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /homedir\(/, "the check names the home folder of the person");
  assert.doesNotMatch(source, /process\.env\.HOME/, "the check reads the home variable of the person");
});

// A session that passes: one studio script ran, the brief was written under design/, and a PreToolUse hook ran and succeeded.
const passing = () => ({
  status: 0,
  events: [
    { type: "system", subtype: "hook_started", hook_event: "SessionStart" },
    { type: "system", subtype: "hook_response", hook_event: "SessionStart", outcome: "success", exit_code: 0 },
    { type: "system", subtype: "hook_started", hook_event: "PreToolUse" },
    { type: "system", subtype: "hook_response", hook_event: "PreToolUse", outcome: "success", exit_code: 0 },
    {
      type: "assistant",
      message: { content: [
        { type: "tool_use", id: "t1", name: "Bash", input: { command: 'bash "$GAME_STUDIOS_PLUGIN/.claude/scripts/project-state.sh" --root .' } },
        { type: "tool_use", name: "Write", input: { file_path: "/work/project/design/game-brief.md" } },
      ] },
    },
    { type: "result", permission_denials: [] },
  ],
  projectRoot: "/work/project",
  folders: ["design/", "production/", "docs/", "project.yaml"],
  maker: "/work/plugin",
  makerChanged: false,
});

test("a session that runs a studio script, writes under design/ and runs a PreToolUse hook passes", () => {
  assert.deepEqual(judgeSession(passing()), []);
});

test("a session that runs no studio script is refused", () => {
  const input = passing();
  input.events[4].message.content = [{ type: "tool_use", name: "Write", input: { file_path: "/work/project/design/game-brief.md" } }];
  assert.ok(judgeSession(input).some((problem) => problem.includes("studio script")));
});

test("a session that writes outside the project folders is refused and names the file", () => {
  const input = passing();
  input.events[4].message.content.push({ type: "tool_use", name: "Write", input: { file_path: "/work/project/notes.txt" } });
  const problem = judgeSession(input).find((text) => text.includes("notes.txt"));
  assert.ok(problem, "no problem names notes.txt");
});

test("a session without a registered hook other than SessionStart is refused", () => {
  const input = passing();
  input.events = input.events.slice(0, 2);
  assert.ok(judgeSession(input).some((problem) => problem.includes("hook other than SessionStart")));
});

test("a failed hook response is named", () => {
  const input = passing();
  input.events[3] = { type: "system", subtype: "hook_response", hook_event: "PreToolUse", outcome: "error", exit_code: 2 };
  assert.ok(judgeSession(input).some((problem) => problem.includes("PreToolUse") && problem.includes("error")));
});

test("a changed maker folder is refused", () => {
  assert.ok(judgeSession({ ...passing(), makerChanged: true }).some((problem) => problem.includes("maker folder changed")));
});

test("a non-zero exit of claude is refused", () => {
  assert.ok(judgeSession({ ...passing(), status: 1 }).some((problem) => problem.includes("exited with status 1")));
});

test("a write that the session reports under the real path of the project is inside the project", () => {
  // On macOS the temporary folder is a link: /var/folders is /private/var/folders, and the session reports the real path.
  const root = mkdtempSync(join(tmpdir(), "game-studios-root-"));
  try {
    const real = realpathSync(root);
    mkdirSync(join(real, "design"));
    const input = passing();
    input.projectRoot = root;
    input.events[4].message.content = [{ type: "tool_use", name: "Write", input: { file_path: join(real, "design", "game-brief.md") } }];
    input.events[4].message.content.unshift({ type: "tool_use", name: "Bash", input: { command: 'bash "$GAME_STUDIOS_PLUGIN/.claude/scripts/project-state.sh"' } });
    assert.deepEqual(judgeSession(input), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the session runs with hook events in its stream and accepted edits, and names the director", () => {
  const args = sessionArgs("/work/plugin");
  assert.ok(args.includes("--include-hook-events"), "the stream holds no hook events");
  assert.equal(args[args.indexOf("--permission-mode") + 1], "acceptEdits");
  assert.equal(args[args.indexOf("--agent") + 1], "director");
  assert.equal(args[args.indexOf("--plugin-dir") + 1], "/work/plugin");
  assert.equal(args[args.indexOf("--add-dir") + 1], "/work/plugin");
});

test("a Bash call of a studio script that the permission mode denied is not a script run", () => {
  const input = passing();
  input.events[5] = { type: "result", permission_denials: [{ tool_name: "Bash", tool_use_id: "t1" }] };
  assert.ok(judgeSession(input).some((problem) => problem.includes("studio script")));
});

test("a studio script run by the literal maker path counts as a script run", () => {
  const input = passing();
  input.events[4].message.content[0].input.command = "bash /work/plugin/.claude/scripts/project-state.sh; ls project.yaml design 2>&1 | head";
  assert.deepEqual(judgeSession(input), []);
});

test("a Bash call of a script outside the maker folder is not a studio script run", () => {
  const input = passing();
  input.events[4].message.content[0].input.command = "bash /work/other/.claude/scripts/project-state.sh";
  assert.ok(judgeSession(input).some((problem) => problem.includes("studio script")));
});

test("the studio script calls are split into the calls that ran and the denied calls", () => {
  const input = passing();
  input.events[4].message.content.push({ type: "tool_use", id: "t2", name: "Bash", input: { command: "bash /work/plugin/.claude/scripts/project-state.sh" } });
  input.events[5] = { type: "result", permission_denials: [{ tool_name: "Bash", tool_use_id: "t1" }] };
  const { ran, denied } = studioScriptCalls({ events: input.events, maker: "/work/plugin" });
  assert.deepEqual(ran.map((call) => call.id), ["t2"]);
  assert.deepEqual(denied.map((call) => call.id), ["t1"]);
});

test("a cancelled Stop hook at the exit of the process is not a failed hook", () => {
  const input = passing();
  input.events.push({ type: "system", subtype: "hook_response", hook_event: "Stop", outcome: "cancelled", exit_code: 1 });
  assert.deepEqual(judgeSession(input), []);
});

test("a cancelled PreToolUse hook is still a failed hook", () => {
  const input = passing();
  input.events[3] = { type: "system", subtype: "hook_response", hook_event: "PreToolUse", outcome: "cancelled", exit_code: 1 };
  assert.ok(judgeSession(input).some((problem) => problem.includes("PreToolUse") && problem.includes("cancelled")));
});

test("the session allows only the scripts of the maker folder, and names the maker folder in the rule", () => {
  const args = sessionArgs("/work/plugin");
  assert.equal(args[args.indexOf("--allowedTools") + 1], "Bash(bash /work/plugin/.claude/scripts/*)");
});
