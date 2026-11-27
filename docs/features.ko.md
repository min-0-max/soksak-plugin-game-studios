# 기능

[English](features.md)

이 저장소의 checklist다. 상태는 `[ ]` 대기, `[~]` 진행, `[o]` 완료, `[!]` 보류, `[-]` 닫힘이다. 각 항목은 입력, 동작, 기대 결과를 적고, 완료한 항목의 결과는 Red와 Green 증거를 적는다.

- [o] T1 — P0: 저장소는 manifest, package 선언, Claude Code Game Studios release `v1.3.0`의 pin(tag, commit, codeload release 파일, sha256), group 설계(`docs/group.md`), 원천(`docs/spec/sources.md`), 이 checklist를 담는다. 결과: `make check`가 통과한다.
- [o] T2 — P0: release build는 pin을 확인하고 release를 복사한다. 입력: pin한 release 파일, 또는 test의 upstream 구조 fixture release 파일. 기대: sha256이 pin과 다른 release 파일은 무엇을 풀기 전에 거부하고, 거부한 build는 파일을 쓰지 않는다. T3이 나열한 `.claude/` 폴더와 `LICENSE`를 mode와 함께 복사한다. release의 그 밖의 것은 복사하지 않는다. fixture로 Red를 먼저 본다. 결과: Red: `scripts/build-release.mjs`가 없을 때 `node --test test/`가 그 파일의 `ERR_MODULE_NOT_FOUND`로 실패했다. Green: `node --test test/`가 5개 test를 모두 통과했고, `pnpm test`가 실제 pin fetch로 exit 0을 냈다(sha256 일치).
- [o] T3 — P0: 경로 규칙. 입력: release 본문, script, hook의 모든 `.claude/` 경로(`v1.3.0`에서 249개 파일, 1,332개 참조). 동작: 각 경로를 메이커 폴더의 파일과 스튜디오가 프로젝트에 쓰는 파일로 나누고, 폴더마다 규칙 하나와 이유, 개수를 담은 `scripts/paths.json`을 쓴다. 기대: build는 메이커 경로를 `$GAME_STUDIOS_PLUGIN/.claude/...`로 바꾸고 프로젝트 경로는 그대로 둔다. 어떤 규칙으로도 분류되지 않는 경로가 있으면 파일, 줄, 경로를 적어 build를 거부한다. test는 build된 폴더를 읽어 분류되지 않은 경로와 상대 경로로 남은 메이커 경로가 없음을 확인한다. 결과: Red: T2 build에서 `node --test test/`가 8개 중 3개를 실패했다. release를 바꾸지 않고 복사했고, 분류되지 않은 참조를 받아들였으며, `scripts/paths.json`이 없었다. Green: `pnpm test`가 고정된 release로 exit 0을 냈고 11개 test가 모두 통과했다(규칙 수가 release의 참조 1,332개와 같고, 규칙 31개, 분류되지 않은 참조 없음). `make check`가 통과했다.
- [ ] T4 — P0: hook. 입력: release `.claude/settings.json`의 hook(event 6종). 기대: `plugin/hooks/hooks.json`은 같은 event, matcher, 명령을 담되, `$CLAUDE_PROJECT_DIR/.claude/hooks/<file>` 대신 `${CLAUDE_PLUGIN_ROOT}/.claude/hooks/<file>`을 가리킨다. test가 항목마다 비교한다. 프로젝트에 쓰는 hook은 T5의 폴더에만 쓴다.
- [ ] T5 — P0: 프로젝트 폴더. 입력: release 본문, script, hook. 동작: 스튜디오가 기본으로 프로젝트에 쓰는 모든 경로를 측정한다. 기대: `folders`는 그 경로를, 그 경로를 쓰는 upstream 파일의 줄과 함께 나열하고, group test가 목록을 적는다.
- [ ] T6 — P0: 혼과 group module. 입력: `@` import를 포함한 release `CLAUDE.md`와 agent 파일 49개. 기대: build는 `CLAUDE.md`의 지시와 풀어 넣은 import로 `director.md`를 쓴다. `maker/game-studios.js`는 아무것도 import하지 않고 `group()`을 내보내며, 그 객체는 `docs/group.md#group-object`와 정확히 같다. `name`이 없는 agent 파일이나 build가 찾지 못하는 import는 그 파일을 적어 build를 거부한다.
- [ ] T7 — P1: release의 설정. 동작: 격리 세션에서 director가 `.claude/settings.json`의 status line과 허용 명령 없이 무엇을 잃는지 측정한다. 어떤 script가 권한을 묻는지, agents plugin이 시작하는 권한 mode에서 세션이 스튜디오 작업 흐름을 실행할 수 있는지 본다. 기대: 결과를 여기 기록한다. group에 허용 명령의 선언 형식이 필요하면 agents 항목을 기록하고 재개 조건으로 적는다.
- [ ] T8 — P0: `plugin.json`은 `@soksak/plugin-api`의 `validateManifest`를 통과하고, `make pack`이 쓴 release의 파일은 `validateReleaseFiles`를 통과하며 `plugin.json`, `maker/`, `plugin/`을 담는다.
- [ ] T9 — P0: 격리 세션이 group을 불러온다. 입력: 메이커 폴더의 `--plugin-dir`와 `--add-dir`를 준 `claude`, 일회용 HOME, 설정 폴더, 프로젝트, model 요청 없음. 기대: init은 director, agent 49개, skill을 각자 이름으로, hook 6종과 함께 나열한다. 메이커 폴더와 프로젝트는 바뀌지 않는다. 검사는 사람의 설정 폴더를 읽지 않는다.
- [ ] T10 — P0: model 요청을 하는 director 세션이 일회용 프로젝트에서 스튜디오 작업 흐름의 첫 단계를 실행한다. 입력: `make check-session`. keychain 항목 `soksak-soul-check`의 token을 읽어 세션 환경에만 넘긴다. 기대: 세션은 질문을 하거나 `design/game-brief.md`를 쓰고, `$GAME_STUDIOS_PLUGIN`의 스튜디오 script를 하나 이상 실행하며, T5의 폴더에만 쓴다.
- [ ] T11 — P1: CI와 release는 gamedev plugin과 같이 실행하고, 첫 push는 success로 끝난다.
- [ ] T12 — P1: 애플리케이션에서 agents plugin이 group을 나열한다. 입력: 일회용 애플리케이션 데이터 폴더에 이 폴더로 설치한 plugin. 기대: 혼 섹션에 `game-studios`가 director를 leader로, 혼 49개와 함께 보인다.
