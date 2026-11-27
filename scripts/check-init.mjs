#!/usr/bin/env node
// Runs one isolated session of the built maker folder plugin/ and judges its init event (docs/features.md T9). The session runs
// in a disposable HOME, a disposable CLAUDE_CONFIG_DIR and an empty project, with no token. ANTHROPIC_BASE_URL points at a port that
// nothing listens on, so a model request cannot reach a server; the session makes none that completes. The check never reads the
// home folder or the configuration folder of the person. A probe hook, given with --settings, records the group variable of the hook
// process in a file outside the maker folder and the project.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const CLOSED_ENDPOINT = "http://127.0.0.1:9";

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

// listing returns the files under folder as relative paths.
function listing(folder) {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else found.push(relative(folder, path));
    }
  };
  walk(folder);
  return found.sort();
}

/**
 * The problems of one init result. events are the parsed stream-json lines of the session; souls, skills and sessionStartHooks are
 * what the maker folder declares; probe is the group variable that the probe hook recorded; plugin is the expected value of it.
 */
export function judgeInit({ events, souls, skills, sessionStartHooks, probe, plugin, makerChanged, projectChanged }) {
  const problems = [];
  const init = events.find((event) => event.type === "system" && event.subtype === "init");
  if (!init) {
    problems.push("the session emitted no init event");
  } else {
    if (!init.agents.includes("director")) problems.push("the init does not list the director");
    for (const soul of souls) if (!init.agents.includes(soul)) problems.push(`the init does not list the soul ${soul}`);
    for (const skill of skills) if (!init.skills.includes(skill)) problems.push(`the init does not list the skill ${skill}`);
  }
  const starts = events.filter((event) => event.subtype === "hook_started" && event.hook_event === "SessionStart").length;
  if (starts !== sessionStartHooks) problems.push(`SessionStart hooks started: ${starts} of ${sessionStartHooks}`);
  for (const response of events.filter((event) => event.subtype === "hook_response" && event.hook_event === "SessionStart")) {
    if (response.outcome !== "success" || response.exit_code !== 0) {
      problems.push(`a SessionStart hook ended with ${response.outcome}, exit status ${response.exit_code}`);
    }
  }
  if (probe !== plugin) problems.push(`GAME_STUDIOS_PLUGIN in the hook process is "${probe}", expected "${plugin}"`);
  const result = events.find((event) => event.type === "result");
  if (!result || result.duration_api_ms !== 0 || result.usage.input_tokens !== 0) problems.push("a model request was made");
  if (makerChanged) problems.push("the maker folder changed");
  if (projectChanged) problems.push("the project changed");
  return problems;
}

// makerSkills returns the skills of the built maker folder: each folder of .claude/skills/ that holds a SKILL.md.
function makerSkills(maker) {
  const folder = join(maker, ".claude", "skills");
  return readdirSync(folder).filter((name) => existsSync(join(folder, name, "SKILL.md"))).sort();
}

// registeredSessionStart returns the number of SessionStart commands that plugin/hooks/hooks.json registers.
function registeredSessionStart(maker) {
  const hooks = JSON.parse(readFileSync(join(maker, "hooks", "hooks.json"), "utf8")).hooks;
  return hooks.SessionStart.reduce((count, group) => count + group.hooks.length, 0);
}

async function runCheck() {
  const maker = join(ROOT, "plugin");
  if (!existsSync(join(maker, ".claude", "agents", "game-studios", "director.md"))) {
    throw new Error("the maker folder is not built: run make build");
  }
  const { group } = await import(pathToFileURL(join(ROOT, "maker", "game-studios.js")).href);
  const souls = group().agents.map((agent) => agent.name).filter((name) => name !== "director");
  const skills = makerSkills(maker);
  const pluginStarts = registeredSessionStart(maker);

  const sandbox = mkdtempSync(join(tmpdir(), "game-studios-init-"));
  try {
    const home = join(sandbox, "home");
    const config = join(sandbox, "config");
    const project = join(sandbox, "project");
    for (const folder of [home, config, project]) mkdirSync(folder, { recursive: true });
    const probeFile = join(sandbox, "probe.txt");
    const probeSettings = join(sandbox, "probe-settings.json");
    writeFileSync(probeSettings, JSON.stringify({
      hooks: { SessionStart: [{ matcher: "", hooks: [{ type: "command", command: `printf '%s' "$GAME_STUDIOS_PLUGIN" > '${probeFile}'` }] }] },
    }));
    const makerBefore = digest(maker);
    const projectBefore = listing(project);

    const run = spawnSync("claude", [
      "-p", "init check", "--output-format", "stream-json", "--verbose", "--max-turns", "1",
      "--settings", probeSettings, "--plugin-dir", maker, "--add-dir", maker,
    ], {
      cwd: project,
      env: { PATH: process.env.PATH, HOME: home, CLAUDE_CONFIG_DIR: config, GAME_STUDIOS_PLUGIN: maker, ANTHROPIC_BASE_URL: CLOSED_ENDPOINT },
      input: "",
      encoding: "utf8",
      timeout: 300000,
      maxBuffer: 64 * 1024 * 1024,
    });
    if (run.error) throw new Error(`claude did not start: ${run.error.message}`);
    const events = run.stdout.split("\n").filter(Boolean).map((line) => JSON.parse(line));
    const probe = existsSync(probeFile) ? readFileSync(probeFile, "utf8") : "";

    const problems = judgeInit({
      events,
      souls,
      skills,
      sessionStartHooks: pluginStarts + 1,
      probe,
      plugin: maker,
      makerChanged: digest(maker) !== makerBefore,
      projectChanged: listing(project).join("\n") !== projectBefore.join("\n"),
    });
    const init = events.find((event) => event.type === "system" && event.subtype === "init");
    process.stdout.write(`init agents: ${init ? init.agents.length : 0}, of them souls ${souls.filter((s) => init?.agents.includes(s)).length} of ${souls.length}\n`);
    process.stdout.write(`init skills: ${init ? init.skills.length : 0}, of them maker skills ${skills.filter((s) => init?.skills.includes(s)).length} of ${skills.length}\n`);
    process.stdout.write(`SessionStart hooks: plugin ${pluginStarts}, probe 1\n`);
    if (problems.length > 0) {
      process.stderr.write(`check-init: ${problems.join("\n  ")}\n`);
      process.exitCode = 1;
      return;
    }
    process.stdout.write("check-init: passed\n");
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runCheck().catch((error) => {
    process.stderr.write(`check-init: ${error.message}\n`);
    process.exit(1);
  });
}
