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

메이커 폴더의 파일은 프로젝트에 쓰지 않는다.

## 프로젝트 기준 경로

release는 프로젝트에 복사해 쓰도록 만들어졌다. 본문과 script는 249개 파일에서 `.claude/` 아래 경로 1,332개를 가리키고(예: `bash .claude/scripts/project-state.sh`), 프로젝트 폴더에서 실행된다. 그런데 메이커 폴더는 프로젝트에 없다. build는 메이커 폴더의 파일을 가리키는 각 경로를 `$GAME_STUDIOS_PLUGIN/.claude/...`로 바꾼다. `GAME_STUDIOS_PLUGIN`은 group 변수 `{plugin}`이다. 스튜디오가 프로젝트에 쓰는 파일을 가리키는 경로는 바꾸지 않는다. release의 나머지 바이트는 바꾸지 않는다. 아래의 프로젝트 루트 접두어 제거만 예외다.

규칙은 `scripts/paths.json`의 순서 있는 목록 `rules`다. 규칙은 `file`(release 경로), `before`(`.claude/` 바로 앞의 문자열) 또는 `folder`(`.claude/` 뒤의 경로)로 맞춘다. 처음 맞는 규칙이 결정한다. `kind`는 `maker`(copy된 파일에서 바꾼다) 또는 `project`(그대로 둔다)다. `count`는 고정된 release가 그 규칙에 가진 참조 수이며, 다르면 build가 release를 거부한다. 어떤 규칙에도 맞지 않는 참조는 파일, 줄, 경로와 함께 build를 거부한다. `$ROOT/`, `$CLAUDE_PROJECT_DIR/`, `${CLAUDE_PROJECT_DIR}/` 뒤의 메이커 참조는 그 접두어를 제거한다. 메이커 파일은 `$GAME_STUDIOS_PLUGIN`으로 찾기 때문이다.

고정된 release의 분류는 그 원천에 따른다.

- `docs/technical-preferences.md`는 `project`다. `/setup-engine`이 프로젝트에 쓰고(`.claude/skills/setup-engine/references/5-technical-preferences.md:17`), `yaml-helper.sh`가 프로젝트 루트에서 읽는다(`.claude/hooks/yaml-helper.sh:1533`, `:2020`). release는 같은 경로에 template을 담지만 그렇다.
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

## Group 객체

- `id`와 `name`: `game-studios`. `plugin`: `plugin`.
- `clis`: `claude`만. group이 claude hook을 쓰기 때문이다.
- `agents`: `director` 다음에 혼 49개. `path`는 `.claude/agents/game-studios/director.md`와 `.claude/agents/<name>.md`다.
- `variables`: `{"GAME_STUDIOS_PLUGIN": "{plugin}"}`.
- `folders`: `project.yaml`, `CLAUDE.md`, `.gitignore`, `design/`, `production/`, `docs/`, `prototypes/`, `tests/`, `assets/`, `evidence/`, `src/`, `Assets/`, `Source/`, 측정한 [프로젝트 폴더](#프로젝트-폴더).
- `rules`: `Run the studio scripts and read the studio documents from $GAME_STUDIOS_PLUGIN; never copy the studio files into the project.`

## 프로젝트 폴더

스튜디오가 기본으로 쓰는 프로젝트 경로다. 각 행은 그 경로를 쓰는 release 파일과 줄을 적는다. 고정된 release(pinned release)에서 측정했다(checklist T5). test `test/group-folders.test.mjs`는 build된 release의 모든 쓰기 줄이 그 경로를 담는지, 그리고 [group 객체](#group-객체)의 `folders`가 같은 집합인지 확인한다. "사용자 확인 후"라고 표시된 행은 그 줄의 질문에 사용자가 답한 뒤에만 쓴다.

| Folder | Writer | Path in the writer line | Condition |
| --- | --- | --- | --- |
| `project.yaml` | `.claude/skills/setup-engine/references/5.5-project-yaml.md:451` | `project.yaml` | 사용자 확인 후 |
| `CLAUDE.md` | `.claude/skills/setup-engine/references/4-claude-md-stack.md:32` | `CLAUDE.md` | 사용자 확인 후 |
| `.gitignore` | `.claude/scripts/web-scaffold.sh:167` | `.gitignore` | 덧붙임 |
| `design/` | `.claude/skills/brainstorm/SKILL.md:92` | `design/` | `design/game-brief.md`, 폴더는 필요할 때 만든다 |
| `production/` | `.claude/agents/economy-designer.md:43` | `production/` | `production/session-state/active.md` |
| `docs/` | `.claude/skills/tech-debt/SKILL.md:74` | `docs/` | 사용자 확인 후 |
| `prototypes/` | `.claude/skills/vertical-slice/SKILL.md:285` | `prototypes/` | `prototypes/index.md` |
| `tests/` | `.claude/skills/test-setup/references/5-smoke-seed.md:8` | `tests/` | `tests/smoke/critical-paths.md` |
| `assets/` | `.claude/skills/localize/SKILL.md:79` | `assets/` | 사용자 확인 후 |
| `evidence/` | `.claude/skills/prototype/references/one-shot-2c-self-check.md:38` | `evidence/` | `evidence/self-check.tsv` |
| `src/` | `.claude/engines/engines.tsv:2` | `src` | Godot과 Web의 code root |
| `Assets/` | `.claude/engines/engines.tsv:3` | `Assets` | Unity의 code root |
| `Source/` | `.claude/engines/engines.tsv:4` | `Source` | Unreal의 code root |

code root와 test root는 engine에 따라 다르다. engine table `.claude/engines/engines.tsv`가 `engine.name`마다 이를 선언하므로, 스튜디오는 선택된 engine의 code root 아래에만 소스를 쓴다. release의 `tools/`, `studio-tests/`, `reports/`는 기본 흐름에 측정된 writer가 없어 목록에 없다.

## release의 설정

release `.claude/settings.json`에는 status line과 허용 명령 목록도 있다. agents plugin의 group에는 둘 다 담을 멤버가 없다. checklist T7이 이것 없이 세션이 무엇을 잃는지 측정하고, group에 선언 형식이 필요하면 agents 항목을 기록한다.
