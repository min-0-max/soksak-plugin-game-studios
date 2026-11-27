# 원천과 라이선스

[English](sources.md)

## Claude Code Game Studios

- 원천: [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios), MIT, copyright Donchitos. `release/upstream.json`은 release tag `v1.3.0`(2026-11-09), 그 commit, codeload release 파일의 sha256을 pin한다.
- release build는 혼이 읽거나 실행하는 `.claude/` 폴더와 `LICENSE`를 메이커 폴더에 복사한다. [프로젝트 기준 경로](../group.ko.md#프로젝트-기준-경로)의 `.claude/` 경로만 `scripts/paths.json`의 규칙에 따라 바꾸고, release `CLAUDE.md`와 `.claude/settings.json`으로 director 혼과 `hooks/hooks.json`을 쓴다.
- 새 release는 pin을 바꾸고 test를 실행해 받는다. 어떤 규칙으로도 분류되지 않는 `.claude/` 경로가 있으면 build를 거부한다.

## 규칙

fork는 마지막 선택이다. upstream 파일의 규칙은 그 결과를 돌려주는 upstream 명령이 없을 때만 plugin 코드에 다시 적고, 코드는 그 upstream 파일을 가리킨다.
