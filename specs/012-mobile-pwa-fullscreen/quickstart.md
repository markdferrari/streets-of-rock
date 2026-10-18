# Quickstart Validation: Mobile PWA and Fullscreen

Run from the repository root on `012-mobile-pwa-fullscreen`. Implementation and automated results are recorded in [validation/implementation.md](validation/implementation.md); physical device and player acceptance remain pending. See [contract](contracts/browser-pwa.md) and [state model](data-model.md).

## Prerequisites

Use pinned Bun 1.4.2, Godot 4.7.2 and matching locked templates, existing GUT/Vitest/Playwright versions, and the existing Blender setup for the full suite. Physical checks require iPhone 12/Safari, Pixel 6/Chrome, five players and a trusted HTTPS test origin serving the complete release. A plain LAN HTTP preview does not establish PWA behavior. Do not provision or publish infrastructure as part of planning.

```sh
bun install --frozen-lockfile
bun run setup:godot
```

Use the existing Playwright browser installation if available; otherwise install the pinned browsers with `bunx playwright install chromium webkit`. Record unavailable prerequisites rather than reporting tests passed.

## Test-first implementation

For each slice, add a meaningful failing test, record the expected failure, implement the smallest change and rerun. `tests/platform/pwa.test.ts` and `tests/e2e/godot-pwa.spec.ts` now exist, and the browser suite is registered in the explicit Playwright config list.

```sh
bun run test:platform -- tests/platform/pwa.test.ts
bun run test:platform
bun run test:godot
bun run typecheck
bun run test:e2e:godot -- godot-pwa.spec.ts
bun run test:e2e:godot -- godot-lifecycle.spec.ts godot-offline.spec.ts godot-loading.spec.ts
bun run test:e2e:release
```

Verify Vitest's selected test summary when narrowing through the repository script; it already supplies directory filters. Platform tests cover activation ordering/cancellation/refusal, installation state, disposal and export metadata. GUT covers Home/Play/Back/Retry and interruption state. E2E covers actual control clicks and complete integration. Update existing flows that assume immediate selection; never bypass the new Home in release acceptance. Add fallback tests with simulated capability/refusal separately from real-browser activation checks.

## Build and inspect

```sh
bun run build
bun run audit:build -- dist
bun run preview -- --dir dist --host 127.0.0.1 --port 4173
```

Inspect `http://127.0.0.1:4173/`, exported manifest, touch icon and installation icon responses. Verify root identity/scope, preferred immersive mode, no duplicate service worker, no missing icons, and inclusion of all icon variants in the inventory. The audit must retain content/file caps and report engine bytes separately. Preview stays running until stopped; use a separate terminal for tests.

## Physical procedures, defined before implementation

For every case record build ID, device, OS/browser version, launch context, expected/actual outcome and evidence. Keep evidence under this feature's `validation/` directory when collected; do not reuse older build evidence as current acceptance.

1. **Entry and fallback (FR-001–003)**: In a fresh tab, observe Home and tap Play. Where supported/allowed, confirm fullscreen on that same tap and selection once. Test refusal/unsupported behavior with usable selection and dismissible guidance. Cancel/drag the Play touch and verify no entry; repeat with keyboard/accessibility activation where available. Enter settings before Play to check unrelated interactions do not request fullscreen. Exit fullscreen, return Home, and verify no forced re-entry; test explicit Enter fullscreen.
2. **Install (FR-004–005)**: Follow only in-game help on each phone. Try dismissing install first; browser play must remain available. Install, close, relaunch from the correct game icon and verify Home, selection, gameplay, pause and results without ordinary browser navigation bars. Check icon quality and no redundant install prompt. Note actual browser-specific installation steps and any OS-controlled areas.
3. **Layout and interruption (FR-001, FR-006)**: Inspect all screens in both landscape orientations, with browser bars expanded/collapsed and system gesture areas visible. During countdown and active combat, hold movement/action and exit fullscreen, rotate or background the app. Verify frozen simulation/animation/active time/audio, cleared inputs, portrait prompt and explicit Resume. Returning to landscape/fullscreen alone must not resume. Repeat five cycles with Home/retry; check duplicate UI/listeners and retained-object trends. Verify simultaneous controls and muted/no-shake/reduced-motion readability after resuming.
4. **Offline and resilience (FR-007)**: Verify complete caching independently in tab and installed contexts. Close, disable networking, cold-launch and finish a full run with intended audio, results and retry in each context. Test interrupted caching, cleared data, missing resources, denied storage/audio and an update pending during countdown/combat. Readiness must remain truthful, failures actionable, loaded gameplay usable and updates deferred between runs. Reconnect/reset context deliberately between cases.
5. **Performance (SC-006)**: Profile complete release runs on both phones, including the busiest encounter and sustained repeated runs. Record frame pacing, stalls, thermal/sustained behavior and build inventory sizes. Target 60 fps and require at least 30 fps per PRD NFR-002; use a diagnostics build only for supplementary measurements and identify it separately. Desktop measurements cannot replace this gate.
6. **Players (SC-004)**: Give five players the game link with no verbal coaching. At least four reach fullscreen or installed immersive play using the guidance; all five can choose browser play without installing. Record outcomes. Existing PRD gameplay/player criteria remain required for overall MVP acceptance, not implicitly re-certified by this entry test.

## Completion checks

```sh
bun run typecheck
bun run test
bun run build
bun run audit:build -- dist
```

Run all existing automated tests before a commit; reuse passing results only for unchanged inputs/tooling. `bun run test` includes platform, Godot, parity, browser/release and Blender tests. Capture logs and report real exit status and failures. Build/audit after relevant final changes; avoid repeated expensive exports without changed inputs. A normal audit validates the build, not physical acceptance. Do not use final acceptance flags or mark feature/MVP accepted until required current device/player evidence exists.

## Local validation environment

This session used ignored temporary Playwright configs and ports 4282/4284 because the default 4181 port was occupied. The isolated final test export is `dist-pwa-test/`; `dist/` remains the release. Browser binaries use `PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers` and local shared libraries use `LD_LIBRARY_PATH=.browser-libs/usr/lib/x86_64-linux-gnu`. Exporters, browser processes and Blender validation subprocesses needed execution outside the filesystem/network sandbox; normal project commands remain unchanged. Do not run exporters concurrently because they temporarily rewrite shared project settings.
