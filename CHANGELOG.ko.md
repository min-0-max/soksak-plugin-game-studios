# 변경 기록

[English](CHANGELOG.md)

## Unreleased

- T11: version 0.0.1가 릴리즈됐다.
- T18: checkout에 `origin/main`이 없는 첫 push에서 pre-push hook이 모든 commit을 검사한다.
- T15-1: `@soksak/plugin-api`와 `@soksak/window-check`는 maker 요구를 담은 core v0.0.61에서 온다.
- T17: package.json의 engines 범위는 `^0.0.61`이다. plugin.json의 `maker` 멤버를 읽는 첫 core release이며, core 0.0.60은 그 멤버를 거부한다.
- T16: package.json의 repository 필드는 registry가 요구하는 https://github.com/min-0-max/soksak-plugin-game-studios 형식이다.
- T11: CI와 release workflow에 gamedev plugin의 build-machine 주석 줄을 두었다. 이 줄은 build와 smoke job을 건너뛰도록 표시한다.

## 0.0.1

- T12: window check `e2e/game-studios-listing.test.mjs`와 `make check-app`이 plugin을 release에서 일회용 configuration directory에 설치하고, agents의 혼 section이 group game-studios를 director를 leader로 나열하는지 검사한다. `@soksak/window-check`는 development dependency이다.
- F1250-6: `plugin.json`이 `maker`를 `soksak`으로 선언한다. 배포 조직의 publisher다.
- agent 17개의 `memory:` 필드를 지우고 notes를 `.game-studios/memory/<agent>/`에 둔다. Technology Stack은 technical preferences에 쓰고, CLAUDE.md와 .gitignore writer는 제거한다 (T14).
- project 파일과 technical preferences를 `.game-studios/`로 옮긴다. build가 `scripts/paths.json`의 `relocations`로 배포 텍스트의 이름을 바꾸고, group object는 `project.yaml`, `CLAUDE.md`, `.gitignore` 파일 대신 `.game-studios/`를 나열한다 (T14).
- group object의 `rules`를 문자열 목록으로 두고, 각 agent의 `cli`를 `claude`로 적는다. agents plugin의 group schema가 이를 요구한다 (T12-1).
- 빌드가 읽기 전에 pin된 release에 `release/patches/`의 patch를 적용한다. web Playwright config와 CI 템플릿은 `PAGE_SHOT_BROWSER`가 가리키는 browser를 쓰며, 프로젝트의 `.claude/` 폴더를 더 이상 가리키지 않는다 (T13-1).
- 저장소를 추가한다: manifest, Claude Code Game Studios release의 pin, group 설계, checklist (T1).
- release build를 추가한다: sha256 pin을 확인한 뒤 release `.claude/`의 나열한 폴더와 `LICENSE`를 `plugin/`에 복사한다 (T2).
- 경로 규칙을 추가한다: `scripts/paths.json`이 고정된 release의 `.claude/` 참조 1,332개를 분류하고, build는 메이커 참조를 `$GAME_STUDIOS_PLUGIN`으로 바꾸며 분류되지 않은 참조를 거부한다 (T3).
- release skill의 Godot parse check 호출을 plugin script 경로로 바꾼다. `-s`는 script 경로를 받고 `--path`가 프로젝트 루트를 유지하기 때문이다 (T3-1).
- `plugin/hooks/hooks.json`을 추가한다: release settings의 hook이며, 각 명령은 `${CLAUDE_PLUGIN_ROOT}`를 가리킨다 (T4).
- 스튜디오가 쓰는 프로젝트 폴더를 측정해 나열한다. 각 폴더는 그 경로를 쓰는 release 줄과 함께 고정된 release에서 측정한다 (T5).
- release `CLAUDE.md`의 import를 풀어 director soul을 쓰고, release의 agent 파일을 group의 soul과 대조한 뒤 `src/group.js`에서 group 모듈을 만든다 (T6).
- 등록된 hook이 프로젝트 폴더에 쓰는 줄을 build된 hook에서 측정해 나열하고, 표를 그 줄들과 대조하는 test를 추가한다 (T4-1).
- manifest는 validateManifest로, pnpm pack의 release tarball은 validateReleaseFiles로 검사하는 test를 추가한다 (T8).
- `make check-init`을 추가한다. model 요청 없이 메이커 폴더의 격리 세션을 실행하고, init 이벤트, SessionStart hook, hook 프로세스의 group 변수, 변하지 않은 폴더를 검사한다 (T9).
- `make check-session`을 추가한다. 일회용 폴더에서 model 요청을 하는 director 세션을 한 번 실행하고 그 transcript를 판정한다 (T10, 진행 중).
- `make check-session`은 세션의 쓰기 경로를 실제 경로로 풀어서 판정한다. 그래서 /private/var로 보고된 쓰기도 프로젝트 안으로 판정된다 (T10).
- `make check-session`은 director 세션을 `--include-hook-events`와 `--permission-mode acceptEdits`로 실행한다 (T10).
- `make check-session`은 maker 폴더의 Bash script만 허용하고, 거부된 Bash 호출을 실행으로 보지 않으며, 종료 시 취소된 Stop hook을 실패로 보지 않는다 (T10).
