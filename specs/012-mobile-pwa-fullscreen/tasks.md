# Tasks: Mobile PWA and Fullscreen

**Input**: Design documents in `specs/012-mobile-pwa-fullscreen/`: [spec](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md), [contract](contracts/browser-pwa.md), [validation guide](quickstart.md).

**Tests**: Test-first implementation is mandatory. Observe meaningful expected failures before the corresponding implementation; record red/green commands and results. Manual procedures are already defined in quickstart. Task completion requires its stated evidence, not merely authored tests.

**Format**: `- [ ] Tnnn [P?] [USn?] Action with paths`. `[P]` means independent files within the explicitly stated batch, after its prerequisites. Paths are repository-relative. FR/SC IDs below are feature-local; PRD references are explicitly prefixed. Preserve existing pinned tooling and unrelated changes, including the four character definition edits present during task generation.

## Phase 1: Setup

**Purpose**: Establish a reproducible, scoped baseline without adding infrastructure.

- [X] T001 Confirm branch `012-mobile-pwa-fullscreen`, preserve unrelated changes, verify pinned prerequisites from `package.json` and `specs/012-mobile-pwa-fullscreen/quickstart.md`, and record baseline typecheck/platform/Godot results plus any unavailable tooling in `specs/012-mobile-pwa-fullscreen/validation/implementation.md`; identify existing failing checks before changing behavior (PRD NFR-001–009).

## Phase 2: Foundational prerequisites

**Purpose**: Provide the shared serializable platform state boundary before story implementations. No story begins until T003 passes.

- [X] T002 Write and observe failing snapshot/message/disposal tests in `tests/platform/bridge.test.ts` for additive PWA state, queued latest status before initialization, default editor behavior and ignored late completions; add the corresponding bridge/editor assertions in `tests/godot/platform/test_lifecycle_audio.gd` (FR-002–007; contract).
- [X] T003 Implement the minimal shared PWA snapshot/status boundary and ownership in `web/browser.ts`, `web/pwa.ts`, `game/platform/browser_bridge.gd` and `game/platform/editor_platform.gd`; keep browser event objects/promises out of Godot, retain protocol version 1 and existing cache messages, and pass T002 before proceeding (FR-002–007).

## Phase 3: US1 — Open the game and play fullscreen (P1)

**Goal**: Home → one Play gesture → fullscreen where allowed, otherwise usable selection with optional guidance.

**Independent test**: Fresh tab, Play by touch and keyboard, permitted/refused/unsupported fullscreen, intentional exit and explicit retry. Selection occurs once; installation is never required. Covers spec Story 1.1–4 and SC-001.

### Tests first

- [X] T004 [P] [US1] Add and observe failing Home/Play/Back/Home-reset/Retry-retained-duo tests in `tests/godot/app/test_session.gd`; verify initial Home does not start run timing and Play works in editor mode (FR-001–002).
- [X] T005 [P] [US1] Add and observe failing tests in `tests/platform/pwa.test.ts` and `tests/platform/semantics.test.ts` for synchronous root fullscreen before intent forwarding, exactly-once activation, 8px drag/cancel/outside-release rejection, stale/hidden/disabled descriptors, held-key/compatibility-event suppression, refusal/unsupported fallback, installed-mode bypass and session-scoped automatic retry suppression (FR-002–003).
- [X] T006 [US1] Register `tests/e2e/godot-pwa.spec.ts` in `playwright.godot.config.ts` and add failing actual-control entry/fallback cases, including aligned DOM/canvas hit regions and all five core screens fitting the available viewport; extend `tests/e2e/godot-release.spec.ts` with ordinary Home/Play entry without test globals (FR-001–003).

### Implementation and integration

- [X] T007 [US1] Add Home phase and valid Play/Back transitions in `game/app/run_session.gd`, wire actions in `game/app/main.gd`, and render lightweight Home/Play in `game/ui/session_screen.gd`; Home/reload clear selection and owned run resources, while Retry retains the duo/readiness flow; pass T004 (FR-001–002).
- [X] T008 [US1] Implement fullscreen state/requests in `web/pwa.ts` and validated interactive platform-button activation in `web/semantics.ts` and `web/browser.ts`; request `document.documentElement` synchronously before forwarding Play, never wait for permission to enter selection, preserve canvas ownership of combat controls, and pass T005 (FR-002–003).
- [X] T009 [US1] Wire current PWA status and render invalidation in `game/app/main.gd` and `game/ui/session_screen.gd`; add dismissible fallback guidance and explicit Enter fullscreen on Home/pause/settings, suppress forced re-entry after exit/refusal, and ensure no fullscreen dependency in normal browser play (FR-003).
- [X] T010 [US1] Add an explicit Play-entry helper in `tests/e2e/helpers/godot.ts`, adapt affected initial-selection flows in `tests/e2e/` to real Home/Play rather than bypassing it, and run US1 platform/Godot/browser/release checks; record results in `specs/012-mobile-pwa-fullscreen/validation/implementation.md` (FR-001–003; T006).

**Checkpoint**: US1 is the first demonstrable increment. It is not acceptance of the full feature; safe interruption and device evidence remain required.

## Phase 4: US2 — Install and launch like an app (P1)

**Goal**: Optional installation and immersive home-screen launch, with truthful offline readiness.

**Prerequisite**: US1 integration provides Home and the privileged-action path.

**Independent test**: Install from each reference browser, close/relaunch, traverse all core screens, then cold-launch offline through full run/results/retry after separately verified caching. Covers Story 2.1–4 and SC-002/005.

### Tests first

- [X] T011 [P] [US2] Add and observe failing manifest/icon export tests in `tests/tooling/export.test.ts` for preferred fullscreen with standalone fallback semantics, stable root identity, PNG/Apple icon metadata, and icon copy/hash/inventory inclusion; verify changed icon bytes change build identity (FR-004–005, FR-007).
- [X] T012 [P] [US2] Extend `tests/platform/pwa.test.ts` with failing installed-mode detection, one-use install offer, synchronous invocation, dismissal/manual-help, prompt suppression and disposal cases; extend `tests/platform/cache-foundation.test.ts` to prove installation status cannot assert cache readiness (FR-004–007).
- [X] T013 [US2] Add failing install/help/installed-state integration cases to `tests/e2e/godot-pwa.spec.ts` and a cold cached Home/Play flow to `tests/e2e/godot-offline.spec.ts`; retain required-resource error, interrupted-cache, blocked-storage/audio and deferred-update assertions in `tests/e2e/godot-loading.spec.ts` and `tests/e2e/godot-release.spec.ts` (FR-004–007; distinguish simulated state tests from actual device installation).

### Implementation and integration

- [X] T014 [US2] Derive 192px/512px PNG, suitable maskable and 180px Apple touch icons from existing SVG artwork in `public/assets/icons/`; update `scripts/godot/export.ts` and `web/shell.html` metadata, icon hashing/copy/inventory/precache inclusion and preferred display mode; retain stable root identity and the single custom worker, then pass T011 (FR-004–005, FR-007).
- [X] T015 [US2] Implement installation detection/offer lifetime and browser-appropriate manual help in `web/pwa.ts`, `web/browser.ts`, `game/app/main.gd` and `game/ui/session_screen.gd`; include dismissible embedded-browser advice, suppress installed prompts, keep installation optional and pass T012 (FR-004–005).
- [X] T016 [US2] Pass T013 and relevant existing cache/update regressions through `web/main.ts`, `web/cache-client.ts` and `web/sw.ts`, making only test-demonstrated fixes if needed; build/audit the exported app and record icon integrity, per-context readiness and test results in `specs/012-mobile-pwa-fullscreen/validation/implementation.md` (FR-007; PRD NFR-006–009).

**Checkpoint**: Installation flows and exported delivery are testable; real OS install UI and offline launches are verified in T022.

## Phase 5: US3 — Keep control through display changes (P2)

**Goal**: Display changes preserve safe layout and pause/Resume semantics without stuck input or background-time advances.

**Prerequisite**: US1 fullscreen path; execute after US2 to avoid shared adapter/UI edits.

**Independent test**: During countdown and combat, hold movement/action, exit fullscreen, rotate/background/return, and explicitly Resume; repeat five cycles. Covers Story 3.1–3 and SC-003.

### Tests first

- [X] T017 [P] [US3] Add and observe failing fullscreen-exit edge, display/visual-viewport resize, listener disposal and stale async callback tests in `tests/platform/bridge.test.ts`; verify consistent canvas/semantic geometry, no duplicate observers and no permanent fullscreen requirement (FR-001, FR-006).
- [X] T018 [P] [US3] Add and observe failing exit-during-countdown/combat tests in `tests/godot/platform/test_lifecycle_audio.gd` and `tests/e2e/godot-lifecycle.spec.ts`, covering frozen simulation/animation/active time/audio, cleared held/pending inputs, explicit Resume, and five Home/retry/display cycles; extend `tests/e2e/godot-input.spec.ts` for simultaneous controls after resume (FR-006).

### Implementation and integration

- [X] T019 [US3] Add owned fullscreen/display-mode/viewport listeners and consistent geometry refresh in `web/browser.ts` and `web/pwa.ts`, with dynamic viewport CSS fallback in `web/shell.html`; keep safe areas counted once, invalidate gestures after changed bounds and pass T017 (FR-001, FR-006).
- [X] T020 [US3] Route fullscreen-exit interruption through `game/app/main.gd`, `game/platform/lifecycle.gd` and existing input/clock/audio handling; update `game/ui/session_screen.gd` layout invalidation where needed, preserve fallback play and explicit Resume, and pass T018 plus affected lifecycle/input suites (FR-006).

**Checkpoint**: All three stories have automated integration coverage; final acceptance requires the following evidence.

## Phase 6: Cross-cutting validation and acceptance

- [X] T021 Run `bun run typecheck`, `bun run test`, `bun run build` and `bun run audit:build -- dist` per `specs/012-mobile-pwa-fullscreen/quickstart.md`; record actual commands/results, build identity, content/file/engine and compressed/cache accounting in `specs/012-mobile-pwa-fullscreen/validation/implementation.md`, resolving introduced failures before any commit and never reporting unavailable suites as passed (FR-001–007; SC-006).
- [ ] T022 On iPhone 12/Safari and Pixel 6/Chrome, execute quickstart procedures 1–4 for real permission/install UI, tab and installed layouts, five interruption cycles, cold offline full run/results/retry, failures and safe updates; record build/OS/browser, screenshots, outcomes and retained-resource observations in `specs/012-mobile-pwa-fullscreen/validation/device.md` (FR-001–007; SC-001–003/005; PRD NFR-001–009).
- [ ] T023 Profile the complete release on both reference phones through busiest encounters and sustained runs, then conduct the five-player entry/install evaluation; record frame pacing/stalls, 60 fps target/30 fps minimum, four-of-five immersive-entry and five-of-five optional browser-play outcomes in `specs/012-mobile-pwa-fullscreen/validation/performance-players.md`; retain outstanding overall PRD player gates explicitly (SC-004/006).
- [X] T024 Reconcile every requirement/scenario against test and device evidence in `specs/012-mobile-pwa-fullscreen/validation/implementation.md`, update `specs/012-mobile-pwa-fullscreen/checklists/requirements.md` and `specs/012-mobile-pwa-fullscreen/quickstart.md` if implementation changes validation details, and leave missing device/player evidence pending; commit only scoped files with a conventional message if committing, after all existing automated tests pass (FR-001–007; SC-001–006).

## Dependencies & Execution Order

```text
T001 → T002 → T003
                 ↓
US1: (T004 ∥ T005), T006 → T007 → T008 → T009 → T010
                 ↓
US2: (T011 ∥ T012), T013 → T014 → T015 → T016
                 ↓
US3: (T017 ∥ T018) → T019 → T020
                 ↓
T021 → T022 → T023 → T024
```

Test tasks precede their corresponding implementation and must demonstrate expected failure. Tests for already-correct regression behavior may pass; do not force artificial failures. New behavior cases must fail for the intended missing behavior. T006/T013 integrations remain red until their full story is connected. US2 and US3 both rely on US1; they are ordered here because their implementation touches the same files. Their independent tests assess distinct outcomes after those declared prerequisites, not fictitious isolation from shared Home/bridge code.

Physical test setup may be arranged earlier, but acceptance measurements must identify the final candidate build. If devices/players/HTTPS are unavailable, report the exact dependency, finish independent automated work and leave T022/T023 unchecked. Device fixes require a reproducing test when automatable, then rerun affected checks and final suite for the changed inputs.

## Parallel Execution Examples

- **US1**: After T003, author/run T004 (GUT session tests) alongside T005 (Vitest PWA/semantics tests). They edit separate files; merge their findings before T007/T008.
- **US2**: After T010, author/run T011 (export metadata/icon tests) alongside T012 (install/cache-state tests). Do not overlap T014/T015 edits to shared browser integration without coordination.
- **US3**: After T016, author/run T017 (browser geometry/listener tests) alongside T018 (Godot lifecycle and E2E tests). Complete both red checks before implementation.

Parallel opportunities describe possible work partitioning, not authorization to spawn agents automatically. Avoid concurrent exporters because they temporarily rewrite shared project/export settings.

## Implementation Strategy

Deliver US1 first as a Home/fullscreen/fallback demonstration, then optional installation/offline delivery in US2 and complete interruption/layout handling in US3. This first increment is the suggested narrow MVP scope for demonstration, not the full project MVP or an accepted mobile release. Complete all three stories and cross-cutting gates for feature acceptance. No new framework, runtime dependency, gameplay tuning, deployment or native package is needed.

## Coverage and generation validation

| Requirement | Primary tasks | Acceptance evidence |
| --- | --- | --- |
| FR-001 | T004, T006–007, T017, T019 | T022; SC-001–003 |
| FR-002–003 | T005–010 | T022; SC-001 |
| FR-004–005 | T011–015 | T022–023; SC-002/004 |
| FR-006 | T017–020 | T022; SC-003 |
| FR-007 | T012–016 | T021–022; SC-005 |
| PRD budgets/performance | T014, T021, T023 | SC-006 |

24 tasks: US1 7, US2 6, US3 4, shared setup/foundation/final validation 7. All tasks have sequential IDs, checkboxes and explicit paths; user-story phases have labels. Before/after task hooks are inapplicable because `.specify/extensions.yml` is absent. Generation validates this task document only; no implementation or device result is claimed.

## Execution status

22/24 tasks complete. T022/T023 require physical reference phones, HTTPS mobile installation, sustained device profiling and five players; see `validation/device.md` and `validation/performance-players.md`. Automated results, baseline failures and serial browser rechecks are recorded in `validation/implementation.md`. Completed verification tasks mean the checks were executed and reconciled; they do not imply the two known character-data test failures passed. No physical acceptance is claimed.
