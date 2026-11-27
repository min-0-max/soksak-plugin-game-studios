# game-studios group

[한국어](group.ko.md)

The game-studios group is the maker group that this plugin contributes to the extension point `agents.makers` of the agents plugin ([maker groups](https://github.com/soksak-app/plugin-agents/blob/main/docs/spec/makers.md)). Its souls are the studio of [sources and licenses](spec/sources.md): a director soul that runs the studio workflow, and the 49 agents of the release, each owning one domain.

## Maker folder

The release build `scripts/build-release.mjs` (`make build`) reads the pin of `release/upstream.json`, refuses a release file whose sha256 differs from the pin, and writes before anything else is changed:

- `plugin/.claude/` with the folders of the release `.claude/` that the souls read or run: `agents`, `skills`, `rules`, `docs`, `scripts`, `engines`, `genres` and `hooks`, the maker rules of [project-relative paths](#project-relative-paths).
- `plugin/hooks/hooks.json`, the hooks of the release `.claude/settings.json`, registered by `--plugin-dir`, with each command naming `${CLAUDE_PLUGIN_ROOT}/.claude/hooks/<file>` instead of `$CLAUDE_PROJECT_DIR/.claude/hooks/<file>`.
- `plugin/.claude/agents/game-studios/director.md`, the director soul, written by this repository from the release `CLAUDE.md` (see [souls](#souls)).
- `plugin/LICENSE`, the license of the release.
- `maker/game-studios.js`, the group module: the source `src/group.js` with the data of the souls, one file with no import.

Before any of these is read, the build applies each patch of `release/patches/*.patch` to the extracted release, in name order, with `git apply --check` and then `git apply`. A patch that does not apply refuses the build and its error names the patch. The four patches correct release text that names a `.claude/` folder of the project: the web Playwright config and the CI template name the browser that `PAGE_SHOT_BROWSER` gives, and in a session with `GAME_STUDIOS_PLUGIN` set, the config uses the browser that `page-shot.sh --which` of the plugin prints. A scaffolded project therefore holds no `.claude/` folder.

No file of the maker folder is written into a project.

## Project-relative paths

The release is made to be copied into the project: its texts and scripts name 1,332 paths under `.claude/` in 249 files, such as `bash .claude/scripts/project-state.sh`, and they run from the project folder, where the maker folder is not. The build rewrites each path that names a file of the maker folder to `$GAME_STUDIOS_PLUGIN/.claude/...`, where `GAME_STUDIOS_PLUGIN` is the group variable `{plugin}`. A path that names a file the studio writes into the project stays unchanged. Every other byte of the release is unchanged, except the dropped project-root prefix described below.

The rules are the ordered list `rules` of `scripts/paths.json`. A rule matches by `file` (a release path), by `before` (the text right before `.claude/`) or by `folder` (the path after `.claude/`); the first matching rule decides. `kind` is `maker` (the reference is rewritten in the copied files) or `project` (the reference is kept). `count` is the number of references that the pinned release holds for the rule, and the build refuses a release that differs from it. A reference that no rule matches refuses the build with its file, line and path. A maker reference that follows `$ROOT/`, `$CLAUDE_PROJECT_DIR/` or `${CLAUDE_PROJECT_DIR}/` drops that prefix, because the maker file is found through `$GAME_STUDIOS_PLUGIN`.

The classification of the pinned release, from its sources:

- `project.yaml` and the technical preferences are relocated, not classified. Every released text file (the `.claude/` files and `CLAUDE.md`) has the names `project.yaml` (in any form, such as `$_YH_ROOT/project.yaml`) and `.claude/docs/technical-preferences.md`, `docs/technical-preferences.md` or `technical-preferences.md` rewritten to `.game-studios/project.yaml` and `.game-studios/technical-preferences.md` before the classification. The rules are the `relocations` of `scripts/paths.json`, applied by `relocateSource` in `scripts/build-release.mjs`; `project.local.yaml` is not matched.
- `.claude/agent-memory/` is `project`: the agents write it into the project, and its rule file states that it never ships (`.claude/rules/agent-memory.md`).
- `.claude/settings.json` and `.claude/statusline.sh` are `project`: the build does not copy them. The hook registration (checklist T4) and the status line (checklist T7) read them.
- The `*/.claude/skills/...` globs of `allowed-tools` are kept: the glob matches the skill at any install location, and a rewrite would make the glob match nothing.
- The `@` imports of `CLAUDE.md` are `maker` references, but `CLAUDE.md` is not copied, so the build does not rewrite them. The director build (checklist T6) resolves them and applies the same rewrite to `director.md`.
- `production/` and the bare `.claude/` name the project's own folders, and comments name them; they are kept.

Kept unchanged, with the reason:

- `.claude/engines/web/scaffold/playwright.config.ts` names `.claude/scripts/page-shot.sh`. `web-scaffold.sh` copies this file into the project, where the script does not exist under the plugin model. The decision waits for a measured session that scaffolds the web engine (checklist T13, which waits for T10).
- `.claude/docs/hooks-reference/pre-commit-code-quality.md:24` documents a git hook that the person installs in the project; the example is kept unchanged.
- `$GAME_STUDIOS_PLUGIN` must be set in the session environment for the rewritten scripts. The group variable sets it, and checklist T9 verifies this.

The Godot parse check calls of `dev-story` and `setup-engine` (`godot --path . -s res://.claude/scripts/godot-parse-check.gd`) are rewritten to the plugin file, because `-s` takes a script path and `--path` keeps the project as the `res://` root for the script arguments (checklist T3-1). Running Godot on this call is not yet measured.

## Souls

| Soul | Work |
|---|---|
| `director` (leader) | The session of the person: the instructions of the release `CLAUDE.md`, with its `@` imports resolved by the build, so the studio workflow (questions, brief, first build, changes, share, grow, finish) runs from the skills of the group |
| the 49 agents of the release, in the order of their files | each the domain its file states, such as `creative-director`, `producer`, `gameplay-programmer`, the engine specialists and `qa-tester` |

The agent files are copied unchanged apart from the path rewrite; their frontmatter (`tools`, `model`, `maxTurns`, `memory`, `disallowedTools`) applies as Claude Code reads it.

The build writes `plugin/.claude/agents/game-studios/director.md` with the frontmatter `name: director` and a description, followed by the release `CLAUDE.md` in which each import line (a line that begins with `@`) is replaced by the text of the file it names; an import that the release does not hold, and an import inside an imported file, refuse the build with the file. The build refuses an agent file without a `name` in its frontmatter, an agent file that the group object does not list as a soul, and a soul of the group object that the release does not hold, each with its file.

## Group object

The object that `group()` of `maker/game-studios.js` returns. The build copies `src/group.js`, which holds this object, to `maker/game-studios.js`, and refuses the build when the agent files of the release and the souls of this object differ ([souls](#souls)). The `folders` are the [project folders](#project-folders).

```json
{
  "id": "game-studios",
  "name": "game-studios",
  "plugin": "plugin",
  "clis": ["claude"],
  "agents": [
    {"name": "director", "path": ".claude/agents/game-studios/director.md", "cli": "claude"},
    {"name": "accessibility-specialist", "path": ".claude/agents/accessibility-specialist.md", "cli": "claude"},
    {"name": "ai-programmer", "path": ".claude/agents/ai-programmer.md", "cli": "claude"},
    {"name": "analytics-engineer", "path": ".claude/agents/analytics-engineer.md", "cli": "claude"},
    {"name": "art-director", "path": ".claude/agents/art-director.md", "cli": "claude"},
    {"name": "audio-director", "path": ".claude/agents/audio-director.md", "cli": "claude"},
    {"name": "community-manager", "path": ".claude/agents/community-manager.md", "cli": "claude"},
    {"name": "creative-director", "path": ".claude/agents/creative-director.md", "cli": "claude"},
    {"name": "devops-engineer", "path": ".claude/agents/devops-engineer.md", "cli": "claude"},
    {"name": "economy-designer", "path": ".claude/agents/economy-designer.md", "cli": "claude"},
    {"name": "engine-programmer", "path": ".claude/agents/engine-programmer.md", "cli": "claude"},
    {"name": "game-designer", "path": ".claude/agents/game-designer.md", "cli": "claude"},
    {"name": "gameplay-programmer", "path": ".claude/agents/gameplay-programmer.md", "cli": "claude"},
    {"name": "godot-csharp-specialist", "path": ".claude/agents/godot-csharp-specialist.md", "cli": "claude"},
    {"name": "godot-gdextension-specialist", "path": ".claude/agents/godot-gdextension-specialist.md", "cli": "claude"},
    {"name": "godot-gdscript-specialist", "path": ".claude/agents/godot-gdscript-specialist.md", "cli": "claude"},
    {"name": "godot-shader-specialist", "path": ".claude/agents/godot-shader-specialist.md", "cli": "claude"},
    {"name": "godot-specialist", "path": ".claude/agents/godot-specialist.md", "cli": "claude"},
    {"name": "lead-programmer", "path": ".claude/agents/lead-programmer.md", "cli": "claude"},
    {"name": "level-designer", "path": ".claude/agents/level-designer.md", "cli": "claude"},
    {"name": "live-ops-designer", "path": ".claude/agents/live-ops-designer.md", "cli": "claude"},
    {"name": "localization-lead", "path": ".claude/agents/localization-lead.md", "cli": "claude"},
    {"name": "narrative-director", "path": ".claude/agents/narrative-director.md", "cli": "claude"},
    {"name": "network-programmer", "path": ".claude/agents/network-programmer.md", "cli": "claude"},
    {"name": "performance-analyst", "path": ".claude/agents/performance-analyst.md", "cli": "claude"},
    {"name": "producer", "path": ".claude/agents/producer.md", "cli": "claude"},
    {"name": "prototyper", "path": ".claude/agents/prototyper.md", "cli": "claude"},
    {"name": "qa-lead", "path": ".claude/agents/qa-lead.md", "cli": "claude"},
    {"name": "qa-tester", "path": ".claude/agents/qa-tester.md", "cli": "claude"},
    {"name": "release-manager", "path": ".claude/agents/release-manager.md", "cli": "claude"},
    {"name": "security-engineer", "path": ".claude/agents/security-engineer.md", "cli": "claude"},
    {"name": "sound-designer", "path": ".claude/agents/sound-designer.md", "cli": "claude"},
    {"name": "systems-designer", "path": ".claude/agents/systems-designer.md", "cli": "claude"},
    {"name": "technical-artist", "path": ".claude/agents/technical-artist.md", "cli": "claude"},
    {"name": "technical-director", "path": ".claude/agents/technical-director.md", "cli": "claude"},
    {"name": "tools-programmer", "path": ".claude/agents/tools-programmer.md", "cli": "claude"},
    {"name": "ue-blueprint-specialist", "path": ".claude/agents/ue-blueprint-specialist.md", "cli": "claude"},
    {"name": "ue-gas-specialist", "path": ".claude/agents/ue-gas-specialist.md", "cli": "claude"},
    {"name": "ue-replication-specialist", "path": ".claude/agents/ue-replication-specialist.md", "cli": "claude"},
    {"name": "ue-umg-specialist", "path": ".claude/agents/ue-umg-specialist.md", "cli": "claude"},
    {"name": "ui-programmer", "path": ".claude/agents/ui-programmer.md", "cli": "claude"},
    {"name": "unity-addressables-specialist", "path": ".claude/agents/unity-addressables-specialist.md", "cli": "claude"},
    {"name": "unity-dots-specialist", "path": ".claude/agents/unity-dots-specialist.md", "cli": "claude"},
    {"name": "unity-shader-specialist", "path": ".claude/agents/unity-shader-specialist.md", "cli": "claude"},
    {"name": "unity-specialist", "path": ".claude/agents/unity-specialist.md", "cli": "claude"},
    {"name": "unity-ui-specialist", "path": ".claude/agents/unity-ui-specialist.md", "cli": "claude"},
    {"name": "unreal-specialist", "path": ".claude/agents/unreal-specialist.md", "cli": "claude"},
    {"name": "ux-designer", "path": ".claude/agents/ux-designer.md", "cli": "claude"},
    {"name": "world-builder", "path": ".claude/agents/world-builder.md", "cli": "claude"},
    {"name": "writer", "path": ".claude/agents/writer.md", "cli": "claude"}
  ],
  "variables": {"GAME_STUDIOS_PLUGIN": "{plugin}"},
  "folders": [".game-studios/", "design/", "production/", "docs/", "prototypes/", "tests/", "assets/", "evidence/", "src/", "Assets/", "Source/"],
  "rules": ["Run the studio scripts and read the studio documents from $GAME_STUDIOS_PLUGIN; never copy the studio files into the project.", "Keep the project configuration in .game-studios/project.yaml and the technical preferences in .game-studios/technical-preferences.md, both in the .game-studios/ folder of the project.", "Read .game-studios/technical-preferences.md, and the engine reference file that its Engine Reference line names, before writing code for the project.", "Keep each soul's notes under .game-studios/memory/<agent>/, where <agent> is the soul's name."]
}
```

## Project folders

The studio writes these project paths by default. Each row names the release file and line that writes the path, measured from the pinned release with its `release/patches/` applied (checklist T5). The test `test/group-folders.test.mjs` checks that every line of the built release contains its path and that the `folders` of the [group object](#group-object) are the same set. A row marked "after confirmation" writes only after the user answers the question on that line.

| Folder | Writer | Path in the writer line | Condition |
| --- | --- | --- | --- |
| `.game-studios/` | `.claude/skills/setup-engine/references/5.5-project-yaml.md:451` | `.game-studios/project.yaml` | after confirmation |
| `design/` | `.claude/skills/brainstorm/SKILL.md:92` | `design/` | `design/game-brief.md`, folders created as needed |
| `production/` | `.claude/agents/economy-designer.md:42` | `production/` | `production/session-state/active.md` |
| `docs/` | `.claude/skills/tech-debt/SKILL.md:74` | `docs/` | after confirmation |
| `prototypes/` | `.claude/skills/vertical-slice/SKILL.md:285` | `prototypes/` | `prototypes/index.md` |
| `tests/` | `.claude/skills/test-setup/references/5-smoke-seed.md:8` | `tests/` | `tests/smoke/critical-paths.md` |
| `assets/` | `.claude/skills/localize/SKILL.md:79` | `assets/` | after confirmation |
| `evidence/` | `.claude/skills/prototype/references/one-shot-2c-self-check.md:38` | `evidence/` | `evidence/self-check.tsv` |
| `src/` | `.claude/engines/engines.tsv:2` | `src` | code root of Godot and Web |
| `Assets/` | `.claude/engines/engines.tsv:3` | `Assets` | code root of Unity |
| `Source/` | `.claude/engines/engines.tsv:4` | `Source` | code root of Unreal |

The code root and the test root depend on the engine: the engine table `.claude/engines/engines.tsv` declares them per `engine.name`, so the studio writes its source under the code root of the chosen engine only. The release folders `tools/`, `studio-tests/` and `reports/` have no measured writer in the default flow and are not listed.

## Hook writes

The registered hooks of `plugin/hooks/hooks.json` write only into the project folder `production/` (checklist T4-1). Each row names a hook file, the lines of that file that write, and the path that the line writes relative to the project; the test `test/hook-writes.test.mjs` checks the table against the built hooks and the [project folders](#project-folders). The writes go to `production/session-logs/`, which the studio creates with `mkdir -p`. The library `yaml-helper.sh` has one more write, `log_decision`, which only the team skills call; no registered hook calls it.

| Hook | Lines | Target | Files |
| --- | --- | --- | --- |
| `log-agent.sh` | 85, 90 | `production/session-logs/` | `agent-audit.log` |
| `log-agent-stop.sh` | 85, 87 | `production/session-logs/` | `agent-audit.log` |
| `pre-compact.sh` | 50, 52 | `production/session-logs/` | `compaction-log.txt` |
| `session-stop.sh` | 52, 86, 87, 110, 111, 170 | `production/session-logs/` | `session-log.md`, `.active-state.hash`, `.session-end.hash`, `session-cost.md` |
| `validate-commit.sh` | 485, 735 | temporary file | the design scan file: the first of `mktemp`, `$TMPDIR/ccgs-commit-$$` or the git directory that opens for writing; outside the project folders |

The `folders` of the group object cover every project target of the table through `production/`. The one temporary row is the only write outside the project folders: `validate-commit.sh` writes a scratch file for its design scan to the system temporary folder or to the git directory of the repository, never to a project folder, so `folders` does not list it.

## Settings of the release

The release `.claude/settings.json` also holds a status line and a list of permitted commands. A group of the agents plugin has no member for either. Checklist T7 measures what a session loses without them and records an agents item when the group needs a declared form.
