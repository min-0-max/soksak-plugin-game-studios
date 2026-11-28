// The window check of the game-studios group (checklist T12): in a project window of an application whose plugins make check-app installed
// from releases into a disposable configuration directory, the souls section of agents (agents.definitions) lists the group game-studios
// with director as its leader and draws its member rows. Every wait ends on a status, and no timer judges the check.
// The tree of the section draws only the rows in its view, so the check judges the rows that it draws: the group row, each drawn member
// row naming a member of the group object of maker/game-studios.js, and the star on the row of director alone; the count of the members
// is judged by the first test, on the group object that the listing stores.
// The agents plugin runs the CLIs of the souls with the HOME of the application, so the check refuses to run while HOME is the home folder
// of the user: the application and the check run with a disposable HOME.
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { cardSidebar, fresh } from "@soksak/window-check/start.mjs";
import { group } from "../maker/game-studios.js";

const SECTIONS = ["agents.running", "agents.definitions"];
const GROUP = group();
const MEMBERS = GROUP.agents.map((agent) => agent.name);
const LEADER = "director";
const LEADER_STAR = "⭐";
const LIMIT = 300000;

/** The surface id of a section: `<space id>/<sidebar id>/<section id>`, found among the surfaces that core.surfaces lists. */
async function sectionSurface(s, sidebar, section) {
  const surfaces = await s.get("core.surfaces");
  const found = surfaces.map((item) => item.surface).filter((surface) => surface.endsWith(`/${sidebar}/${section}`));
  assert.equal(found.length, 1, `section ${section} of sidebar ${sidebar} has ${found.length} surfaces: ${JSON.stringify(found)}`);
  return found[0];
}

/** The items of an element that a surface drew, from exposure.snapshot. */
async function itemsOf(s, surface, name) {
  const snapshot = await s.request("exposure.snapshot");
  const owner = snapshot.groups.find((entry) => entry.owner === "surface" && entry.surface === surface);
  assert.ok(owner, `exposure.snapshot has no group of the surface ${surface}`);
  return owner.element.find((entry) => entry.name === name)?.items ?? [];
}

test("the group object of the maker has director first and 49 souls", () => {
  assert.equal(MEMBERS[0], LEADER);
  assert.equal(MEMBERS.length, 50);
});

for (const app of Object.values(APPS)) {
  test(`${app.name}: the souls section of agents lists the game-studios group with director as its leader`, { timeout: LIMIT }, async (t) => {
    assert.notEqual(process.env.HOME, userInfo().homedir, "the check runs with a disposable HOME: a soul session must not read the home folder of the user");
    const s = await open(t, app);
    await fresh(s, {});

    const root = realpathSync(mkdtempSync(join(tmpdir(), "soksak-game-studios-listing-")));
    s.cleanup(() => rmSync(root, { recursive: true, force: true }));
    s.cleanupSteps(
      async () => {
        for (const entry of await s.get("host.windows")) {
          if (entry.window !== s.window) await s.on(entry.window).close();
        }
        await s.windows(1, "the check left an extra window");
      },
      async () => {
        for (const project of await s.get("core.projects")) {
          if (project.root === root) await s.run("core.project.close", { id: project.id });
        }
        await s.run("core.projects.flush");
      },
    );

    await s.run("core.settings.set", { patch: { projectOpening: "windows" }, scope: "common" });
    await s.run("core.project.open", { root, color: "#7db4ff" });
    const window = s.on((await s.windows(2, "the project window did not open")).find((entry) => entry.window !== s.window).window);
    const focused = (await window.get("core.grid")).cards.find((card) => card.focused);
    assert.ok(focused, "the project window has no focused card");
    await window.run("core.card.add-tab", { card: focused.id, plugin: "agents" });
    const [sidebar] = await cardSidebar(window, { plugin: "agents", sections: SECTIONS });
    const souls = await sectionSurface(window, sidebar, "agents.definitions");
    await window.until("agents.groups", (value) => Array.isArray(value) && value.includes(GROUP.id), `the souls section did not list the group ${GROUP.id}`, { surface: souls });

    // The drawn rows: the group row by its name, then member rows, each the name of a member of the group.
    const rows = (await itemsOf(window, souls, "agents.definitions.row")).map((item) => item.text.trim().split(/\s+/)[0]);
    const at = rows.indexOf(GROUP.name);
    assert.ok(at >= 0, `the souls section draws no row of the group ${GROUP.name}: ${JSON.stringify(rows)}`);
    const members = rows.slice(at + 1);
    assert.ok(members.length > 1 && members.every((text) => MEMBERS.includes(text)), `the member rows of ${GROUP.name} are ${JSON.stringify(members)}`);
    assert.ok(members.includes(LEADER), `the souls section draws no row of ${LEADER}: ${JSON.stringify(members)}`);
    const stars = (await itemsOf(window, souls, "agents.definitions.leader")).filter((item) => item.text.includes(LEADER_STAR));
    assert.deepEqual(stars.map((item) => item.params), [{ group: GROUP.id, id: LEADER }]);
  });
}
