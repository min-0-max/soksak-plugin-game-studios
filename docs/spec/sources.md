# Sources and licenses

[한국어](sources.ko.md)

## Claude Code Game Studios

- Source: [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios), MIT, copyright Donchitos. `release/upstream.json` pins the release tag `v1.3.0` (2026-11-09), its commit and the sha256 of its codeload release file.
- The release build copies the folders of `.claude/` that the souls read or run, and `LICENSE`, into the maker folder. It changes only the `.claude/` paths of [project-relative paths](../group.md#project-relative-paths), each by a rule of `scripts/paths.json`, and writes the director soul and `hooks/hooks.json` from the release `CLAUDE.md` and `.claude/settings.json`.
- A new release is taken by changing the pin and running the tests; a `.claude/` path that no rule classifies refuses the build.

## Rule

A fork is the last choice. A rule of an upstream file is restated in plugin code only when no upstream command returns its result, and the code names the upstream file.
