# Implementation evidence — feature 012

Branch: `012-mobile-pwa-fullscreen`. Preserve pre-existing edits to all four `content/characters/*.json` files. No extensions/hooks configured. Existing ignores cover this private Bun/Godot project; no publishing/Docker/Terraform setup applies.

## Baseline

- `bun run typecheck`: passed.
- `bun run test:platform`: existing frozen character digest failure in `tests/tooling/reference.test.ts:30`, caused by the pre-existing character edits. The asynchronous baseline also picked up the new failing foundation test, so its total is not a pristine baseline; isolated red/green results below distinguish this.
- `bun run test:godot`: 160/161 passed; pre-existing hero presentation expectation at line 35 expected 240 but observed 500 with the user character edits.
- Foundation red: `bunx vitest run tests/platform/bridge.test.ts`: 1 failed / 7 passed, missing PWA snapshot. Foundation green: 8 passed. Editor PWA default assertion passes in GUT; existing unrelated hero failure remains.

Manual procedures are defined before implementation in `../quickstart.md`. Physical phones, trusted mobile HTTPS and five players are not available through this workspace; device acceptance will remain pending. No changes to user character tuning or frozen historical digests are authorized by this feature.

## Implementation checks

- Home/session red: missing `play`/`back` methods and initial Home assertion failed as expected. New Home/Play/Back assertions now pass in the full GUT run.
- PWA controller red: five tests failed because `PwaController` did not exist. Gesture red: `PlatformGesture` missing. Green: bridge, PWA, semantics and export suites passed 32 tests; subsequent display-mode/disposal check also passes.
- Icon/export red: manifest helper absent; green verifies fullscreen preference, root identity and raster icon signatures. PNGs are rasterizations of existing SVG artwork via local Chromium; no new runtime dependency.
- Lifecycle red: missing `should_interrupt`; green: full GUT run 162/163 tests pass, retaining only the baseline 500-versus-240 assertion. Fullscreen-exit browser test passes five repeated combat interruption/Resume cycles.
- `bun run build:test`: passed, build `1fc9dcf8d27ea84eb24b04acdafc66c6826570e88e6e90b00be690a894fd3be0`, 9,975,187 content bytes. Sandbox denied Godot socket use; elevated local export succeeded.
- `bun run build`: passed, build `06e1201438ec3fc7f79a23f970abd352402c9f7ec6e61a7a044ef54a961de94c`.
- `bun run audit:build -- dist`: passed, 6.23 MiB content, 37.96 MiB verified engine, 46,333,530 cached bytes, gzip estimate 16,610,607 bytes, Brotli estimate 14,653,690 bytes. New icons are hashed/copied/inventoried/precached by the existing export pipeline.
- `bun run test:platform`: 100/101 pass; only the baseline frozen character digest fails.
- `bun run test:parity`: all 26 current-rule fixtures match exactly; no gameplay drift.
- Browser validation uses temporary configs under ignored `.tmp/` on ports 4281/4283 because port 4181 already belongs to another server. First PWA run exposed two test-stub mistakes (accessing documentElement before parsing and assigning a read-only media-query property); fixed test stubs use the Element prototype and property descriptors. These failures are not counted as product passes.

## Final candidate and visual review

- Final release: `c05e7a404049a8831e991ba44eadc5bf9674d697303163e42872ff901b7c80a6`; audit passes with 6,529,154 content bytes and 39,804,840 verified engine bytes. Cached total 46,333,994 bytes; gzip estimate 16,611,190, Brotli estimate 14,654,003.
- Final isolated Web Test: `51533978668ce94a0024eb560e9e4a4cb3e3f3499327c09c7d14ab14ea1b6cca` in ignored `dist-pwa-test/`.
- Focused pre-wrap browser run: all 8 Chromium/WebKit PWA cases pass. Portrait cue red/green: 1/2 then 2/2 pass in `test_art_credits.gd`. Visual review caught clipped installation instructions; added a meaningful width regression (failed as expected), enabled wrapping before assigning text, then all 3 tests in that script passed.
- [Desktop Home](evidence/desktop-home.png) and [desktop installation help](evidence/desktop-install-help.png): Chromium 844×390 previews of final release. Checked button layout and instruction wrapping. These are not physical-device evidence.
- Initial full browser run was intentionally interrupted after 14 passes to run the final wrapped build with three workers on isolated port 4284. Its interrupted result is not a suite pass.
- Release test proxy now uses Playwright's configured base URL, avoiding a hardcoded 4182 connection when running isolated validation. The initial failure was ECONNREFUSED in the test proxy; the corrected insecure-origin test passes.
- `bun run test` was executed and stopped at the pre-existing character-digest failure (101/102 platform/tooling tests pass). Remaining suites are run separately so this known failure does not hide new regressions. No commit is made while the existing test suite fails.
