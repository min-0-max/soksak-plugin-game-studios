# game-studios plugin repository: the install, test, check and pack targets (docs/features.md).
.PHONY: install test build check pack check-push check-init check-session check-app install-hooks

# install acquires the locked dependencies; test, check and pack consume them without installing.
install:
	pnpm install --frozen-lockfile

# test builds the maker folder plugin/ and maker/ from the pinned source, then runs the tests of this plugin.
test:
	pnpm test

# build writes plugin/ and maker/ from the release pinned in release/upstream.json (it fetches the release file when no file is given).
build:
	pnpm run release

# check runs the document and command checks of the kit release that package.json pins.
check:
	pnpm exec sok-check docs
	pnpm exec sok-check commands

# pack writes the plugin release with pnpm pack.
pack: check build
	@test -n "$(OUT)" || { echo "make pack OUT=<folder>" >&2; exit 2; }
	pnpm pack --pack-destination $(OUT)

# The checks that a push needs: the commit messages and the checklist history of the pushed range, because a published commit
# is kept; CI runs the tests and checks on the pushed commits.
# RANGE holds the commits of the pushed refs; the pre-push hook sets it, and it defaults to origin/main..HEAD.
check-push:
	pnpm exec sok-check commits "$(or $(RANGE),origin/main..HEAD)"
	pnpm exec sok-check docs --range "$(or $(RANGE),origin/main..HEAD)"


# check-init runs one isolated session of the built maker folder with no model request, and judges its init event and the probe
# hook (scripts/check-init.mjs, docs/features.md T9); it needs no token and makes no request that completes.
check-init: build
	node scripts/check-init.mjs

# check-session runs one live director session of the built maker folder in disposable folders, with the token of the keychain
# item soksak-soul-check passed only in the session environment, and judges its transcript (scripts/check-session.mjs, docs/features.md T10).
check-session: build
	node scripts/check-session.mjs

# check-app runs the window checks of e2e against the application (docs/features.md T12). It first installs the plugins of the checks into
# a disposable configuration directory through sok: game-studios from GAME_STUDIOS_RELEASE (`make pack OUT=<folder>`), agents from
# AGENTS_RELEASE, terminal from TERMINAL_RELEASE and its sidecar from TERMINAL_SIDECAR_RELEASE. SOK is the sok of the application bundle.
# The checks run only locally, because they need the application, and with a disposable HOME.
CHECK_WORK ?= $(TMPDIR)/soksak-game-studios-check
check-app:
	@test -n "$(SOK)" -a -n "$(GAME_STUDIOS_RELEASE)" -a -n "$(AGENTS_RELEASE)" -a -n "$(TERMINAL_RELEASE)" -a -n "$(TERMINAL_SIDECAR_RELEASE)" || { echo "make check-app SOK=<sok> GAME_STUDIOS_RELEASE=<tgz> AGENTS_RELEASE=<tgz> TERMINAL_RELEASE=<tgz> TERMINAL_SIDECAR_RELEASE=<tgz>" >&2; exit 2; }
	node e2e/fixtures/install.mjs --sok "$(SOK)" --config-dir "$(CHECK_WORK)/config" --work "$(CHECK_WORK)" --plugin "$(GAME_STUDIOS_RELEASE)" --plugin "$(AGENTS_RELEASE)" --plugin "$(TERMINAL_RELEASE)" --sidecar "$(TERMINAL_SIDECAR_RELEASE)"
	SOKSAK_CONFIG_DIR="$(CHECK_WORK)/config" node --test --test-timeout=300000 e2e/

# Sets this repository to use .githooks, which checks commit messages and records at commit time.
install-hooks:
	@git config core.hooksPath .githooks
