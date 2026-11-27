# game-studios group

[English](group.md)

game-studios group은 이 plugin이 agents plugin의 확장 지점 `agents.makers`에 제공하는 메이커 group이다([maker groups](https://github.com/soksak-app/plugin-agents/blob/main/docs/spec/makers.md)). 혼은 [원천과 라이선스](spec/sources.ko.md)의 스튜디오다. 스튜디오 작업 흐름을 실행하는 director 혼과, release의 agent 49개가 각자 한 영역을 맡는다.

## 메이커 폴더

release build `scripts/build-release.mjs`(`make build`)는 `release/upstream.json`의 pin을 읽고, sha256이 pin과 다른 release 파일을 거부한다. 다른 것을 바꾸기 전에 다음을 쓴다.

- `plugin/.claude/`: release `.claude/` 중 혼이 읽거나 실행하는 폴더. `agents`, `skills`, `rules`, `docs`, `scripts`, `engines`, `genres`, `hooks`, 그리고 본문이 가리키는 다른 폴더다(checklist T3이 release에서 나열한다).
- `plugin/hooks/hooks.json`: release `.claude/settings.json`의 hook. `--plugin-dir`가 등록하며, 각 명령은 `$CLAUDE_PROJECT_DIR/.claude/hooks/<file>` 대신 `${CLAUDE_PLUGIN_ROOT}/.claude/hooks/<file>`을 가리킨다.
- `plugin/.claude/agents/game-studios/director.md`: 이 저장소가 release `CLAUDE.md`로 쓰는 director 혼([혼](#혼) 참고).
- `plugin/LICENSE`: release의 라이선스.
- `maker/game-studios.js`: group module. 원천 `src/group.js`와 혼의 데이터를 담은 import 없는 한 파일이다.

메이커 폴더의 파일은 프로젝트에 쓰지 않는다.

## 프로젝트 기준 경로

release는 프로젝트에 복사해 쓰도록 만들어졌다. 본문과 script는 249개 파일에서 `.claude/` 아래 경로 1,332개를 가리키고(예: `bash .claude/scripts/project-state.sh`), 프로젝트 폴더에서 실행된다. 그런데 메이커 폴더는 프로젝트에 없다. build는 메이커 폴더의 파일을 가리키는 각 경로를 `$GAME_STUDIOS_PLUGIN/.claude/...`로 바꾼다. `GAME_STUDIOS_PLUGIN`은 group 변수 `{plugin}`이다. 스튜디오가 프로젝트에 쓰는 파일을 가리키는 경로는 바꾸지 않는다. 각 변경은 `scripts/paths.json`의 규칙 하나를 따르며, 규칙은 폴더, 이유, 개수를 적는다. 어떤 규칙으로도 분류되지 않는 `.claude/` 경로가 있으면 build가 release를 거부한다. 그래서 새 upstream 경로는 배포 전에 결정된다. release의 나머지 바이트는 바꾸지 않는다.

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
- `folders`: 스튜디오가 쓰는 프로젝트 파일과 폴더. release에서 측정한다(checklist T5). 적어도 프로젝트의 `design/`, `production/`, `prototypes/`, `src/`, `docs/`, `project.yaml`이다.
- `rules`: `Run the studio scripts and read the studio documents from $GAME_STUDIOS_PLUGIN; never copy the studio files into the project.`

## release의 설정

release `.claude/settings.json`에는 status line과 허용 명령 목록도 있다. agents plugin의 group에는 둘 다 담을 멤버가 없다. checklist T7이 이것 없이 세션이 무엇을 잃는지 측정하고, group에 선언 형식이 필요하면 agents 항목을 기록한다.
