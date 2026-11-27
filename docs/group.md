# game-studios group

[한국어](group.ko.md)

The game-studios group is the maker group that this plugin contributes to the extension point `agents.makers` of the agents plugin ([maker groups](https://github.com/soksak-app/plugin-agents/blob/main/docs/spec/makers.md)). Its souls are the studio of [sources and licenses](spec/sources.md): a director soul that runs the studio workflow, and the 49 agents of the release, each owning one domain.

## Maker folder

The release build `scripts/build-release.mjs` (`make build`) reads the pin of `release/upstream.json`, refuses a release file whose sha256 differs from the pin, and writes before anything else is changed:

- `plugin/.claude/` with the folders of the release `.claude/` that the souls read or run: `agents`, `skills`, `rules`, `docs`, `scripts`, `engines`, `genres`, `hooks` and the other folders that the texts name (checklist T3 lists them from the release).
- `plugin/hooks/hooks.json`, the hooks of the release `.claude/settings.json`, registered by `--plugin-dir`, with each command naming `${CLAUDE_PLUGIN_ROOT}/.claude/hooks/<file>` instead of `$CLAUDE_PROJECT_DIR/.claude/hooks/<file>`.
- `plugin/.claude/agents/game-studios/director.md`, the director soul, written by this repository from the release `CLAUDE.md` (see [souls](#souls)).
- `plugin/LICENSE`, the license of the release.
- `maker/game-studios.js`, the group module: the source `src/group.js` with the data of the souls, one file with no import.

No file of the maker folder is written into a project.

## Project-relative paths

The release is made to be copied into the project: its texts and scripts name 1,332 paths under `.claude/` in 249 files, such as `bash .claude/scripts/project-state.sh`, and they run from the project folder, where the maker folder is not. The build rewrites each path that names a file of the maker folder to `$GAME_STUDIOS_PLUGIN/.claude/...`, where `GAME_STUDIOS_PLUGIN` is the group variable `{plugin}`. A path that names a file the studio writes into the project stays unchanged. Each rewrite follows one rule of `scripts/paths.json`, which names the folder, the reason and the count; the build refuses a release that has a `.claude/` path that no rule classifies, so a new upstream path is decided before it ships. Every other byte of the release is unchanged.

## Souls

| Soul | Work |
|---|---|
| `director` (leader) | The session of the person: the instructions of the release `CLAUDE.md`, with its `@` imports resolved by the build, so the studio workflow (questions, brief, first build, changes, share, grow, finish) runs from the skills of the group |
| the 49 agents of the release, in the order of their files | each the domain its file states, such as `creative-director`, `producer`, `gameplay-programmer`, the engine specialists and `qa-tester` |

The agent files are copied unchanged apart from the path rewrite; their frontmatter (`tools`, `model`, `maxTurns`, `memory`, `disallowedTools`) applies as Claude Code reads it.

## Group object

- `id` and `name`: `game-studios`; `plugin`: `plugin`.
- `clis`: `claude` only, because the group needs claude hooks.
- `agents`: `director`, then the 49 souls, with `path` `.claude/agents/game-studios/director.md` and `.claude/agents/<name>.md`.
- `variables`: `{"GAME_STUDIOS_PLUGIN": "{plugin}"}`.
- `folders`: the project files and folders that the studio writes, measured from the release (checklist T5): at least `design/`, `production/`, `prototypes/`, `src/`, `docs/` of the project and `project.yaml`.
- `rules`: `Run the studio scripts and read the studio documents from $GAME_STUDIOS_PLUGIN; never copy the studio files into the project.`

## Settings of the release

The release `.claude/settings.json` also holds a status line and a list of permitted commands. A group of the agents plugin has no member for either. Checklist T7 measures what a session loses without them and records an agents item when the group needs a declared form.
