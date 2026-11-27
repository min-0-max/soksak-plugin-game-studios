# game-studios group

[English](group.md)

game-studios group은 이 plugin이 agents plugin의 확장 지점 `agents.makers`에 제공하는 메이커 group이다([maker groups](https://github.com/soksak-app/plugin-agents/blob/main/docs/spec/makers.md)). 혼은 [원천과 라이선스](spec/sources.ko.md)의 스튜디오다. 스튜디오 작업 흐름을 실행하는 director 혼과, release의 agent 49개가 각자 한 영역을 맡는다.

## 메이커 폴더

release build `scripts/build-release.mjs`(`make build`)는 `release/upstream.json`의 pin을 읽고, sha256이 pin과 다른 release 파일을 거부한다. 다른 것을 바꾸기 전에 다음을 쓴다.

- `plugin/.claude/`: release `.claude/` 중 혼이 읽거나 실행하는 폴더. `agents`, `skills`, `rules`, `docs`, `scripts`, `engines`, `genres`, `hooks`다. 이는 [프로젝트 기준 경로](#프로젝트-기준-경로)의 메이커 규칙이다.
- `plugin/hooks/hooks.json`: release `.claude/settings.json`의 hook. `--plugin-dir`가 등록하며, 각 명령은 `$CLAUDE_PROJECT_DIR/.claude/hooks/<file>` 대신 `${CLAUDE_PLUGIN_ROOT}/.claude/hooks/<file>`을 가리킨다.
- `plugin/.claude/agents/game-studios/director.md`: 이 저장소가 release `CLAUDE.md`로 쓰는 director 혼([혼](#혼) 참고).
- `plugin/LICENSE`: release의 라이선스.
- `maker/game-studios.js`: group module. 원천 `src/group.js`와 혼의 데이터를 담은 import 없는 한 파일이다.

위 파일을 읽기 전에 빌드는 추출한 release에 `release/patches/*.patch`의 각 patch를 이름 순서로 `git apply --check`, 다음에 `git apply`로 적용한다. 적용되지 않는 patch는 빌드를 거부하고, 오류가 그 patch의 이름을 밝힌다. 네 patch는 프로젝트의 `.claude/` 폴더를 가리키는 release 문구를 바로잡는다. web Playwright config와 CI 문구는 `PAGE_SHOT_BROWSER`가 주는 browser를 가리키고, `GAME_STUDIOS_PLUGIN`이 설정된 세션에서는 config가 플러그인의 `page-shot.sh --which`가 출력하는 browser를 쓴다. 따라서 scaffold된 프로젝트는 `.claude/` 폴더를 갖지 않는다.

메이커 폴더의 파일은 프로젝트에 쓰지 않는다.

## 프로젝트 기준 경로

release는 프로젝트에 복사해 쓰도록 만들어졌다. 본문과 script는 249개 파일에서 `.claude/` 아래 경로 1,332개를 가리키고(예: `bash .claude/scripts/project-state.sh`), 프로젝트 폴더에서 실행된다. 그런데 메이커 폴더는 프로젝트에 없다. build는 메이커 폴더의 파일을 가리키는 각 경로를 `$GAME_STUDIOS_PLUGIN/.claude/...`로 바꾼다. `GAME_STUDIOS_PLUGIN`은 group 변수 `{plugin}`이다. 스튜디오가 프로젝트에 쓰는 파일을 가리키는 경로는 바꾸지 않는다. release의 나머지 바이트는 바꾸지 않는다. 아래의 프로젝트 루트 접두어 제거만 예외다.

규칙은 `scripts/paths.json`의 순서 있는 목록 `rules`다. 규칙은 `file`(release 경로), `before`(`.claude/` 바로 앞의 문자열) 또는 `folder`(`.claude/` 뒤의 경로)로 맞춘다. 처음 맞는 규칙이 결정한다. `kind`는 `maker`(copy된 파일에서 바꾼다) 또는 `project`(그대로 둔다)다. `count`는 고정된 release가 그 규칙에 가진 참조 수이며, 다르면 build가 release를 거부한다. 어떤 규칙에도 맞지 않는 참조는 파일, 줄, 경로와 함께 build를 거부한다. `$ROOT/`, `$CLAUDE_PROJECT_DIR/`, `${CLAUDE_PROJECT_DIR}/` 뒤의 메이커 참조는 그 접두어를 제거한다. 메이커 파일은 `$GAME_STUDIOS_PLUGIN`으로 찾기 때문이다.

고정된 release의 분류는 그 원천에 따른다.

- `project.yaml`과 technical preferences는 분류하지 않고 옮긴다. 배포된 텍스트 파일(`.claude/` 파일과 `CLAUDE.md`)의 `project.yaml`(`$_YH_ROOT/project.yaml`처럼 어떤 형태든)과 `.claude/docs/technical-preferences.md`, `docs/technical-preferences.md`, `technical-preferences.md`는 분류 전에 `.game-studios/project.yaml`과 `.game-studios/technical-preferences.md`로 바뀐다. 규칙은 `scripts/paths.json`의 `relocations`이며 `scripts/build-release.mjs`의 `relocateSource`가 적용한다. `project.local.yaml`은 일치하지 않는다.
- `.claude/agent-memory/`는 `project`다. agent가 프로젝트에 쓰고, 규칙 파일이 배포되지 않는다고 적는다(`.claude/rules/agent-memory.md`).
- `.claude/settings.json`과 `.claude/statusline.sh`는 `project`다. build가 복사하지 않는다. hook 등록(checklist T4)과 status line(checklist T7)이 읽는다.
- `allowed-tools`의 `*/.claude/skills/...` glob은 유지한다. glob은 설치 위치와 무관하게 skill과 맞고, 바꾸면 아무것과도 맞지 않는다.
- `CLAUDE.md`의 `@` import는 `maker` 참조지만 `CLAUDE.md`를 복사하지 않으므로 build가 바꾸지 않는다. director build(checklist T6)가 이를 해석하고 `director.md`에 같은 변경을 적용한다.
- `production/`과 bare `.claude/`는 프로젝트 자신의 폴더를 가리키며, 주석도 그렇게 적는다. 유지한다.

어떤 변경도 맞지 않아 그대로 둔다. 이유는 다음과 같다.

- `.claude/engines/web/scaffold/playwright.config.ts`는 `.claude/scripts/page-shot.sh`를 가리킨다. `web-scaffold.sh`가 이 파일을 프로젝트에 복사하는데, plugin 모델에서 그 script는 프로젝트에 없다. 결정은 web engine을 scaffold하는 측정된 session을 기다린다(checklist T13, T10을 기다린다).
- `.claude/docs/hooks-reference/pre-commit-code-quality.md:24`는 사용자가 프로젝트에 설치하는 git hook을 설명한다. 예시는 그대로 둔다.
- 바뀐 script에는 session 환경에 `$GAME_STUDIOS_PLUGIN`이 설정되어야 한다. group 변수가 이를 설정하며, checklist T9가 검증한다.

`dev-story`와 `setup-engine`의 Godot parse check 호출(`godot --path . -s res://.claude/scripts/godot-parse-check.gd`)은 plugin 파일로 바꾼다. `-s`는 script 경로를 받고, `--path`가 script 인수의 `res://` 루트로 프로젝트를 유지하기 때문이다(checklist T3-1). 이 호출을 Godot로 실행한 측정은 아직 없다.

## 혼

| 혼 | 일 |
|---|---|
| `director` (leader) | 사람의 세션. release `CLAUDE.md`의 지시를 담고 `@` import는 build가 풀어 넣는다. 그래서 스튜디오 작업 흐름(질문, 기획서, 첫 빌드, 변경, 공유, 확장, 마무리)이 group의 skill로 실행된다 |
| release의 agent 49개, 파일 순서대로 | 각 파일이 적은 영역. 예: `creative-director`, `producer`, `gameplay-programmer`, engine 전문가, `qa-tester` |

agent 파일은 경로 변경 외에는 그대로 복사한다. frontmatter(`tools`, `model`, `maxTurns`, `memory`, `disallowedTools`)는 Claude Code가 읽는 대로 적용된다.

build는 `plugin/.claude/agents/game-studios/director.md`를 frontmatter `name: director`와 description을 붙여 쓰고, 그 뒤에 release `CLAUDE.md`를 잇는다. 이때 `@`로 시작하는 import 줄은 그 줄이 가리키는 파일의 본문으로 바뀐다. release가 가진 파일이 아닌 import와 import된 파일 안의 import는 그 파일을 적어 build를 거부한다. build는 frontmatter에 `name`이 없는 agent 파일, group 객체가 soul로 나열하지 않은 agent 파일, release가 가진 파일이 없는 group 객체의 soul을 각각 파일과 함께 거부한다.

## Group 객체

`maker/game-studios.js`의 `group()`이 돌려주는 객체다. build는 `src/group.js`(이 객체를 담는다)를 `maker/game-studios.js`로 복사하며, release의 agent 파일과 이 객체의 soul이 다르면 build를 거부한다([혼](#혼)). `folders`는 [프로젝트 폴더](#프로젝트-폴더)다.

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

## 프로젝트 폴더

스튜디오가 기본으로 쓰는 프로젝트 경로다. 각 행은 그 경로를 쓰는 release 파일과 줄을 적는다. 고정된 release(pinned release)에서 `release/patches/`를 적용한 뒤 측정했다(checklist T5). test `test/group-folders.test.mjs`는 build된 release의 모든 쓰기 줄이 그 경로를 담는지, 그리고 [group 객체](#group-객체)의 `folders`가 같은 집합인지 확인한다. "사용자 확인 후"라고 표시된 행은 그 줄의 질문에 사용자가 답한 뒤에만 쓴다.

| Folder | Writer | Path in the writer line | Condition |
| --- | --- | --- | --- |
| `.game-studios/` | `.claude/skills/setup-engine/references/5.5-project-yaml.md:451` | `.game-studios/project.yaml` | 사용자 확인 후 |
| `design/` | `.claude/skills/brainstorm/SKILL.md:92` | `design/` | `design/game-brief.md`, 폴더는 필요할 때 만든다 |
| `production/` | `.claude/agents/economy-designer.md:42` | `production/` | `production/session-state/active.md` |
| `docs/` | `.claude/skills/tech-debt/SKILL.md:74` | `docs/` | 사용자 확인 후 |
| `prototypes/` | `.claude/skills/vertical-slice/SKILL.md:285` | `prototypes/` | `prototypes/index.md` |
| `tests/` | `.claude/skills/test-setup/references/5-smoke-seed.md:8` | `tests/` | `tests/smoke/critical-paths.md` |
| `assets/` | `.claude/skills/localize/SKILL.md:79` | `assets/` | 사용자 확인 후 |
| `evidence/` | `.claude/skills/prototype/references/one-shot-2c-self-check.md:38` | `evidence/` | `evidence/self-check.tsv` |
| `src/` | `.claude/engines/engines.tsv:2` | `src` | Godot과 Web의 code root |
| `Assets/` | `.claude/engines/engines.tsv:3` | `Assets` | Unity의 code root |
| `Source/` | `.claude/engines/engines.tsv:4` | `Source` | Unreal의 code root |

code root와 test root는 engine에 따라 다르다. engine table `.claude/engines/engines.tsv`가 `engine.name`마다 이를 선언하므로, 스튜디오는 선택된 engine의 code root 아래에만 소스를 쓴다. release의 `tools/`, `studio-tests/`, `reports/`는 기본 흐름에 측정된 writer가 없어 목록에 없다.

## Hook 쓰기

`plugin/hooks/hooks.json`에 등록된 hook은 프로젝트 폴더 `production/`에만 쓴다(checklist T4-1). 각 행은 hook 파일, 쓰는 줄, 그 줄이 프로젝트 기준으로 쓰는 경로를 적는다. test `test/hook-writes.test.mjs`가 이 표를 build된 hook 및 [프로젝트 폴더](#프로젝트-폴더)와 대조한다. 쓰기는 `production/session-logs/`로 가며, 스튜디오는 `mkdir -p`로 그 폴더를 만든다. 라이브러리 `yaml-helper.sh`에는 쓰기가 하나 더 있는 `log_decision`이 있는데, 이를 호출하는 것은 team skill뿐이고 등록된 hook은 호출하지 않는다.

| Hook | Lines | Target | Files |
| --- | --- | --- | --- |
| `log-agent.sh` | 85, 90 | `production/session-logs/` | `agent-audit.log` |
| `log-agent-stop.sh` | 85, 87 | `production/session-logs/` | `agent-audit.log` |
| `pre-compact.sh` | 50, 52 | `production/session-logs/` | `compaction-log.txt` |
| `session-stop.sh` | 52, 86, 87, 110, 111, 170 | `production/session-logs/` | `session-log.md`, `.active-state.hash`, `.session-end.hash`, `session-cost.md` |
| `validate-commit.sh` | 485, 735 | temporary file | 설계 검사 파일: 여는 데 성공하는 첫 `mktemp`, `$TMPDIR/ccgs-commit-$$`, git 디렉터리 중 하나이며 프로젝트 폴더 밖이다 |

group 객체의 `folders`는 `production/`을 통해 표의 프로젝트 대상을 모두 덮는다. 임시 행은 프로젝트 폴더 밖에 쓰는 유일한 행이다. `validate-commit.sh`는 설계 검사용 임시 파일을 시스템 임시 폴더 또는 저장소의 git 디렉터리에 쓰며 프로젝트 폴더에는 쓰지 않으므로, `folders`는 이를 나열하지 않는다.

## release의 설정

release `.claude/settings.json`에는 status line과 허용 명령 목록도 있다. agents plugin의 group에는 둘 다 담을 멤버가 없다. checklist T7이 이것 없이 세션이 무엇을 잃는지 측정하고, group에 선언 형식이 필요하면 agents 항목을 기록한다.
