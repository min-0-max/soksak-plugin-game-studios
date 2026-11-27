#!/usr/bin/env node
// Runs one live director session of the built maker folder plugin/ with a model request, and judges its transcript (docs/features.md
// T10). The token of the keychain item soksak-soul-check is read for the account of the person and passed only in the environment of
// the disposable session as CLAUDE_CODE_OAUTH_TOKEN; it is never printed or written. The session runs in a disposable HOME, a
// disposable CLAUDE_CONFIG_DIR and an empty project. The check never reads the home folder or the configuration folder of the person.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SERVICE = "soksak-soul-check";
const ERR_SECITEM_NOT_FOUND = 44; // the exit status of `security find-generic-password` when the item is missing
// sessionArgs returns the arguments of the live session: the director, the stream of its events with the hook events, and the maker
// folder. acceptEdits is the permission mode of the accepted edits (the same as the gamedev check): the session writes into its disposable
// project. The one allow rule covers the scripts of the maker folder; a person approves every other Bash call in the app.
export function sessionArgs(maker) {
  return [
    "-p", REQUEST, "--agent", "director",
    "--output-format", "stream-json", "--verbose", "--include-hook-events", "--max-turns", "40",
    "--permission-mode", "acceptEdits",
    "--allowedTools", `Bash(bash ${maker}/.claude/scripts/*)`,
    "--plugin-dir", maker, "--add-dir", maker,
  ];
}

// The request starts the studio's own entry point, /start, which asks where the person is, and it gives the answers to the questions
// that /start and the director ask, so a print-mode session needs no answer. The session runs in print mode.
export const REQUEST = "/start I want to make a game: a small 2D platformer in Godot. Answers: 1) I have an idea, a 2D platformer; "
  + "2) core hook: one unusual mechanic explored across levels, your default; 3) scope: game-jam size, one mechanic and about 5 levels; "
  + "4) look: low-res pixel art, cozy and calm; 5) desktop, keyboard and gamepad; 6) GDScript; 7) workflow mode: minimal. "
  + "I approve the draft: write design/game-brief.md without another question.";

/** The token of the keychain item of service for account. A missing item throws the command that stores it. */
export function readToken(service, account) {
  const run = spawnSync("security", ["find-generic-password", "-s", service, "-a", account, "-w"], { encoding: "utf8" });
  if (run.error) throw new Error(`security did not start: ${run.error.message}`);
  if (run.status === ERR_SECITEM_NOT_FOUND) {
    throw new Error(
      `keychain item ${service} for account ${account} is missing. Run \`claude setup-token\` in a terminal, then store the printed token with ` +
      `\`security add-generic-password -a "${account}" -s ${service} -w\` and paste the token at the prompt.`,
    );
  }
  // stderr is not printed: a failure of security must not echo any part of the keychain request.
  if (run.status !== 0) throw new Error(`security could not read keychain item ${service}: exit status ${run.status}`);
  const token = run.stdout.replace(/\r?\n$/, "");
  if (!token) throw new Error(`keychain item ${service} for account ${account} is empty`);
  return token;
}

// digest returns the relative path and the content hash of every file under folder; a missing folder digests to "absent".
function digest(folder) {
  if (!existsSync(folder)) return "absent";
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(`${relative(folder, path)} ${createHash("sha256").update(readFileSync(path)).digest("hex")}`);
    }
  };
  walk(folder);
  return files.join("\n");
}

// realOf returns the path with every symbolic link of its existing part resolved; the part that does not exist is appended unchanged.
function realOf(path) {
  const rest = [];
  let current = resolve(path);
  while (!existsSync(current)) {
    rest.unshift(basename(current));
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return join(realpathSync(current), ...rest);
}

// projectPathOf returns the path of file relative to projectRoot. Both are resolved through their real paths, so a path that the session
// reports through a symbolic link, such as /private/var for /var on macOS, lies in the project that is given through the link.
export function projectPathOf(projectRoot, file) {
  return relative(realOf(projectRoot), realOf(file));
}

// inFolders reports whether a project-relative path lies in one of the folders of the group object: an entry that ends with "/"
// names a folder, and any other entry names one file.
export function inFolders(file, folders) {
  return folders.some((entry) => (entry.endsWith("/") ? file.startsWith(entry) : file === entry));
}

function isStudioScript(command, maker) {
  return command.includes("$GAME_STUDIOS_PLUGIN/.claude/scripts/") || command.includes(`${maker}/.claude/scripts/`);
}

/**
 * The Bash calls of the studio scripts of one session, split into the calls that ran and the calls that the permission mode denied.
 * A script is named by the variable GAME_STUDIOS_PLUGIN or by the literal maker folder path.
 */
export function studioScriptCalls({ events, maker }) {
  const calls = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content.filter((part) => part.type === "tool_use"));
  const denied = events.filter((event) => event.type === "result").flatMap((event) => event.permission_denials ?? []).map((denial) => denial.tool_use_id);
  const scripts = calls.filter((call) => call.name === "Bash" && isStudioScript(String(call.input.command), maker));
  return { ran: scripts.filter((call) => !denied.includes(call.id)), denied: scripts.filter((call) => denied.includes(call.id)) };
}

/**
 * The problems of one live session: the exit status, the hook responses, a studio script of GAME_STUDIOS_PLUGIN, the files that the
 * session wrote into the project, and the maker folder. events are the parsed stream-json lines; folders are the project folders
 * of the group object.
 */
export function judgeSession({ status, events, projectRoot, folders, maker, makerChanged }) {
  const problems = [];
  if (status !== 0) problems.push(`claude exited with status ${status}`);
  // A Stop hook that is async ends cancelled when the process exits; that cancellation is not a failure of the hook.
  const responses = events.filter((event) => event.subtype === "hook_response" && !(event.hook_event === "Stop" && event.outcome === "cancelled"));
  for (const response of responses) {
    if (response.outcome !== "success" || response.exit_code !== 0) {
      problems.push(`a ${response.hook_event} hook ended with ${response.outcome}, exit status ${response.exit_code}`);
    }
  }
  const ran = events.filter((event) => event.subtype === "hook_response" && event.hook_event !== "SessionStart" && event.outcome === "success");
  if (ran.length === 0) problems.push("no hook other than SessionStart ran");
  const calls = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content.filter((part) => part.type === "tool_use"));
  // A Bash call that the permission mode denied did not run, so it is not a script run.
  if (studioScriptCalls({ events, maker }).ran.length === 0) problems.push("the session ran no studio script of $GAME_STUDIOS_PLUGIN");
  const writes = calls.filter((call) => call.name === "Write" || call.name === "Edit").map((call) => projectPathOf(projectRoot, call.input.file_path));
  for (const file of writes) {
    if (!inFolders(file, folders)) problems.push(`the session wrote ${file}, outside the project folders`);
  }
  if (makerChanged) problems.push("the maker folder changed");
  return problems;
}

async function runCheck() {
  const maker = join(fileURLToPath(new URL(".", import.meta.url)), "..", "plugin");
  if (!existsSync(join(maker, ".claude", "agents", "game-studios", "director.md"))) throw new Error("the maker folder is not built: run make build");
  const user = process.env.USER;
  if (!user) throw new Error("USER is not set, so the keychain account is unknown");
  const { group } = await import(pathToFileURL(join(maker, "..", "maker", "game-studios.js")).href);
  const folders = group().folders;

  const token = readToken(SERVICE, user);
  const makerBefore = digest(maker);
  const sandbox = mkdtempSync(join(tmpdir(), "game-studios-session-"));
  try {
    const home = join(sandbox, "home");
    const config = join(sandbox, "config");
    const project = join(sandbox, "project");
    for (const folder of [home, config, project]) mkdirSync(folder, { recursive: true });

    const run = spawnSync("claude", sessionArgs(maker), {
      cwd: project,
      env: { PATH: process.env.PATH, HOME: home, CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_OAUTH_TOKEN: token, GAME_STUDIOS_PLUGIN: maker },
      encoding: "utf8",
      timeout: 900000,
      maxBuffer: 256 * 1024 * 1024,
    });
    if (run.error) throw new Error(`claude did not start: ${run.error.message}`);
    // The token never reaches the output of this check: any copy of it in the session output is replaced before it is read.
    const output = run.stdout.split(token).join("[masked]");
    // The masked transcript is kept in the temporary folder, so a failed judgement can be read after the sandbox is removed.
    const transcript = join(tmpdir(), `game-studios-check-session-${process.pid}-${Date.now()}.jsonl`);
    writeFileSync(transcript, output);
    process.stdout.write(`transcript: ${transcript}\n`);
    const events = output.split("\n").filter(Boolean).map((line) => JSON.parse(line));
    const result = events.find((event) => event.type === "result") ?? {};
    const problems = judgeSession({ status: run.status, events, projectRoot: project, folders, maker, makerChanged: digest(maker) !== makerBefore });

    const calls = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content.filter((part) => part.type === "tool_use"));
    process.stdout.write(`cost: ${result.total_cost_usd ?? "unknown"} USD, turns: ${result.num_turns ?? "unknown"}, API time: ${result.duration_api_ms ?? "unknown"} ms\n`);
    process.stdout.write(`skill calls: ${calls.filter((c) => c.name === "Skill").map((c) => c.input.skill).join(" > ") || "none"}\n`);
    const studio = studioScriptCalls({ events, maker });
    process.stdout.write(`studio scripts run: ${studio.ran.map((c) => c.input.command.slice(0, 160)).join(" | ") || "none"}\n`);
    process.stdout.write(`studio scripts denied: ${studio.denied.map((c) => c.input.command.slice(0, 160)).join(" | ") || "none"}\n`);
    process.stdout.write(`godot commands: ${calls.filter((c) => c.name === "Bash" && /\bgodot\b/.test(String(c.input.command))).map((c) => c.input.command.slice(0, 200)).join(" | ") || "none"}\n`);
    process.stdout.write(`files written: ${calls.filter((c) => c.name === "Write" || c.name === "Edit").map((c) => projectPathOf(project, c.input.file_path)).join(", ") || "none"}\n`);
    process.stdout.write(`permission denials: ${(result.permission_denials ?? []).map((d) => `${d.tool_name}`).join(", ") || "none"}\n`);
    if (problems.length > 0) {
      process.stderr.write(`check-session: ${problems.join("; ")}\n`);
      process.exitCode = 1;
      return;
    }
    process.stdout.write("check-session passed\n");
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runCheck().catch((error) => {
    process.stderr.write(`check-session: ${error.message}\n`);
    process.exitCode = 1;
  });
}
