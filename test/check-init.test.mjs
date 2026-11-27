// Checks the judgement of the isolated init check (scripts/check-init.mjs, docs/features.md T9): the init event of a session that
// makes no model request must list the director, the souls, the skills of the maker folder and the SessionStart hooks of the
// plugin, the group variable must reach the hook process, and neither the maker folder nor the project may change.
import assert from "node:assert/strict";
import test from "node:test";
import { judgeInit } from "../scripts/check-init.mjs";

const SOULS = ["accessibility-specialist", "producer"];
const SKILLS = ["dev-story", "gate-check"];
const MAKER = "/work/plugin";

// A session that passes: the init lists the director, the souls and the skills (with built-in names too), two SessionStart hooks run
// and succeed, the probe hook sees the group variable, and no model request completed.
function passing(overrides = {}) {
  const init = {
    type: "system",
    subtype: "init",
    agents: ["director", "accessibility-specialist", "producer", "Explore"],
    skills: ["dev-story", "gate-check", "deep-research"],
  };
  const events = [
    init,
    { type: "system", subtype: "hook_started", hook_event: "SessionStart" },
    { type: "system", subtype: "hook_started", hook_event: "SessionStart" },
    { type: "system", subtype: "hook_response", hook_event: "SessionStart", outcome: "success", exit_code: 0 },
    { type: "system", subtype: "hook_response", hook_event: "SessionStart", outcome: "success", exit_code: 0 },
    { type: "result", duration_api_ms: 0, usage: { input_tokens: 0, output_tokens: 0 } },
  ];
  return {
    events,
    souls: SOULS,
    skills: SKILLS,
    sessionStartHooks: 2,
    probe: MAKER,
    plugin: MAKER,
    makerChanged: false,
    projectChanged: false,
    ...overrides,
  };
}

test("a session that lists the director, the souls, the skills and the hooks, and changes nothing, passes", () => {
  assert.deepEqual(judgeInit(passing()), []);
});

test("an init without the director is refused", () => {
  const input = passing();
  input.events[0].agents = input.events[0].agents.filter((name) => name !== "director");
  assert.ok(judgeInit(input).some((problem) => problem.includes("director")));
});

test("a soul missing from the init is named", () => {
  const input = passing();
  input.events[0].agents = input.events[0].agents.filter((name) => name !== "producer");
  assert.ok(judgeInit(input).some((problem) => problem.includes("producer")));
});

test("a skill missing from the init is named", () => {
  const input = passing();
  input.events[0].skills = input.events[0].skills.filter((name) => name !== "gate-check");
  assert.ok(judgeInit(input).some((problem) => problem.includes("gate-check")));
});

test("a SessionStart hook that did not run is named", () => {
  const input = passing();
  input.events.splice(2, 1); // the second hook_started of SessionStart
  assert.ok(judgeInit(input).some((problem) => problem.includes("SessionStart") && problem.includes("1 of 2")));
});

test("a SessionStart hook that failed is named", () => {
  const input = passing();
  input.events[3] = { type: "system", subtype: "hook_response", hook_event: "SessionStart", outcome: "error", exit_code: 2 };
  assert.ok(judgeInit(input).some((problem) => problem.includes("SessionStart") && problem.includes("error")));
});

test("a group variable that does not reach the hook process is named with both values", () => {
  const input = passing({ probe: "" });
  const problem = judgeInit(input).find((text) => text.includes("GAME_STUDIOS_PLUGIN"));
  assert.ok(problem, "no problem names GAME_STUDIOS_PLUGIN");
  assert.ok(problem.includes(MAKER), problem);
});

test("a completed model request is refused", () => {
  const input = passing();
  input.events[5] = { type: "result", duration_api_ms: 812, usage: { input_tokens: 9, output_tokens: 3 } };
  assert.ok(judgeInit(input).some((problem) => problem.includes("model request")));
});

test("a changed maker folder or project is refused", () => {
  assert.ok(judgeInit(passing({ makerChanged: true })).some((problem) => problem.includes("maker folder changed")));
  assert.ok(judgeInit(passing({ projectChanged: true })).some((problem) => problem.includes("project changed")));
});

test("a session without an init event is refused", () => {
  const input = passing();
  input.events = input.events.filter((event) => event.subtype !== "init");
  assert.ok(judgeInit(input).some((problem) => problem.includes("no init event")));
});
