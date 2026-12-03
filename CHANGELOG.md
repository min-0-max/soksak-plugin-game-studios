# Changelog

[한국어](CHANGELOG.ko.md)

## Unreleased

- T11: Version 0.0.1 is released.
- T18: The pre-push hook checks every commit of the first push, when the checkout has no `origin/main`.
- T15-1: `@soksak/plugin-api` and `@soksak/window-check` come from core v0.0.61, which ships the maker requirement.
- T17: The engines range of package.json is `^0.0.61`, the first core release that reads the `maker` member of plugin.json; core 0.0.60 refuses that member.
- T16: The package.json repository field is https://github.com/min-0-max/soksak-plugin-game-studios, the form that the registry requires.
- T11: The CI and release workflows carry the build-machine comment lines of the gamedev plugin, which name the build and smoke jobs as skipped.

## 0.0.1

- T12: The window check `e2e/game-studios-listing.test.mjs` and `make check-app` install the plugins from releases into a disposable configuration directory and check that the souls section of agents lists the group game-studios with director as its leader; `@soksak/window-check` is a development dependency.
- F1250-6: `plugin.json` declares `maker` as `soksak`, the publisher of the release organisation.
- Moves the notes to `.game-studios/memory/<agent>/`, removes the `memory:` field of the 17 agents, and writes the Technology Stack to the technical preferences: the CLAUDE.md and .gitignore writers are removed (T14).
- Moves the project file and the technical preferences into `.game-studios/`: the build rewrites their names in the release texts by the `relocations` of `scripts/paths.json`, and the group object lists `.game-studios/` instead of the files `project.yaml`, `CLAUDE.md` and `.gitignore` (T14).

- The group object has `rules` as a list of text and names `claude` as the `cli` of each agent, as the group schema of the agents plugin requires (T12-1).
- Applies the patches of `release/patches/` to the pinned release before the build reads it. The web Playwright config and the CI template name the browser of `PAGE_SHOT_BROWSER` and no longer name a `.claude/` folder of the project (T13-1).
- Adds the repository: the manifest, the pin of the Claude Code Game Studios release, the design of the group and the checklist (T1).
- Adds the release build: it checks the sha256 pin, then copies the listed folders of the release `.claude/` and `LICENSE` into `plugin/` (T2).
- Adds the path rules: `scripts/paths.json` classifies the 1,332 `.claude/` references of the pinned release; the build rewrites the maker references to `$GAME_STUDIOS_PLUGIN` and refuses an unclassified reference (T3).
- Rewrites the Godot parse check calls of the release skills to the plugin script path, because `-s` takes a script path and `--path` keeps the project root (T3-1).
- Adds `plugin/hooks/hooks.json`: the hooks of the release settings, each command naming `${CLAUDE_PLUGIN_ROOT}` (T4).
- Lists the project folders that the studio writes, each with the release line that writes it, measured from the pinned release (T5).
- Writes the director soul from the release `CLAUDE.md` with its imports resolved, and the group module from `src/group.js`, after the agent files of the release are checked against the souls of the group (T6).
- Lists the writes of the registered hooks into the project folders, measured in the built hooks, and tests the table against them (T4-1).
- Adds tests that check the manifest with validateManifest and the release tarball of pnpm pack with validateReleaseFiles (T8).
- Adds `make check-init`, which runs an isolated session of the maker folder with no model request and checks its init event, the SessionStart hooks, the group variable in the hook process and the unchanged folders (T9).
- Adds `make check-session`, which runs one live director session with a model request in disposable folders and judges its transcript (T10, in progress).
- `make check-session` resolves the paths of the session writes through their real paths, so a write reported under /private/var is judged inside the project (T10).
- `make check-session` runs the director session with `--include-hook-events` and `--permission-mode acceptEdits` (T10).
- `make check-session` allows only the Bash scripts of the maker folder, judges a denied Bash call as not run, and does not fail on a Stop hook cancelled at exit (T10).
