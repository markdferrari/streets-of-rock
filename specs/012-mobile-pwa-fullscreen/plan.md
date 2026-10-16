# Implementation Plan: Mobile PWA and Fullscreen

**Branch**: `012-mobile-pwa-fullscreen` | **Date**: 2026-10-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/012-mobile-pwa-fullscreen/spec.md`

## Summary

Add a lightweight Home screen with Play, optional installation help, and deliberate fullscreen controls. Extend the existing TypeScript browser adapter and Godot UI/session bridge. Request fullscreen synchronously from genuine browser activation of selected semantic buttons, enclosing the entire document; continue to fighter selection even when refused. Preserve the custom export, verified caching, deterministic gameplay and interruption behavior. Installed launches prefer fullscreen with standalone fallback.

Repository inspection corrected the spec's assumption of an existing Play button: the current session starts in selection. This feature adds Home explicitly; it does not change selection, readiness, combat or retry semantics after entry.

## Technical Context

**Language/Version**: GDScript on pinned Godot 4.7.2; TypeScript 6.0.3; Bun 1.4.2.

**Primary Dependencies**: Existing Godot Compatibility renderer and non-threaded web templates, Workbox 7.4.1; no new runtime dependency. Vitest 4.1.11 and Playwright 1.63.0 remain pinned.

**Storage**: Existing local settings and verified Cache Storage/service worker; fullscreen attempts, guidance dismissal and pending installation offers live only in document memory. No new persistent schema, account or backend.

**Testing**: Vitest platform/tooling tests; GUT 9.7.1 session/lifecycle tests; Playwright Chromium/WebKit export tests; physical-phone and five-player validation. Commands in [quickstart.md](quickstart.md).

**Target Platform**: iPhone 12/Safari and Pixel 6/Chrome, browser tabs and installed modes; record actual OS/browser versions rather than assuming identical fullscreen support.

**Project Type**: Landscape mobile-browser game with installable PWA shell.

**Performance Goals**: PRD NFR-002: 60 fps target, at least 30 fps in busiest encounter through a complete run; no new per-frame browser polling.

**Constraints**: PRD NFR-001–009, existing 30 MiB content/16 MiB per-content-file limits; engine and complete compressed/cached sizes reported separately. User activation and browser permissions govern fullscreen/install; installation is optional. HTTPS required outside localhost.

**Scale/Scope**: One application shell and Home entry, seven feature requirements, existing five core screen groups; no gameplay or content expansion.

## Constitution Check

Pre-research review: passed planning gates using the feature spec and existing project constraints. Post-design review: passed; no policy exceptions. Checked boxes denote design coverage, not completed runtime acceptance.

- [x] **Specification-led delivery:** FR-001–007 map to PRD NFR-001–009 and numbered story scenarios. Scope and corrected Home assumption are explicit; no gameplay tuning changes.
- [x] **Touch combat:** Retain canvas ownership of combat controls; only platform-action semantic buttons capture pointer input. Validate cancellation, simultaneous inputs, safe areas, muted/reduced-motion cues and explicit Resume.
- [x] **Test-first implementation:** Add failing behavior tests before each implementation slice in the existing Vitest/GUT/Playwright suites. Manual procedures are defined in quickstart before visual work. Deterministic game rules remain authoritative.
- [x] **Mobile-web reliability:** Retain one custom worker and truthful per-context cache verification; exercise failure, safe update, audio/storage and lifecycle cases in tab and installed modes.
- [x] **Focused scope and measured quality:** No new runtime dependencies or renderer changes. Derive raster icons from existing editable SVG artwork. Record both phone profiles and five-player entry results; retain overall PRD player gates.
- [x] **Delivery discipline:** Work remains on feature branch `012-mobile-pwa-fullscreen`. Run all existing tests before any commit and record actual results. Physical acceptance and feature completion remain pending until evidence exists.

## Project Structure

### Documentation (this feature)

```text
specs/012-mobile-pwa-fullscreen/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/browser-pwa.md
└── checklists/requirements.md
```

`tasks.md` is the next workflow output, not part of this planning command.

### Source Code (repository root)

```text
web/browser.ts, semantics.ts, main.ts, shell.html
web/pwa.ts                              # proposed small browser state/privilege helper
web/cache-client.ts, sw.ts              # retain existing caching ownership
scripts/godot/export.ts                 # manifest, icon identity/copy/inventory
public/assets/icons/                    # SVG sources plus derived PNG variants
 game/app/run_session.gd, main.gd
 game/ui/session_screen.gd
 game/platform/browser_bridge.gd, editor_platform.gd, lifecycle.gd
 tests/platform/                        # browser/PWA/semantic behavior
 tests/tooling/export.test.ts
 tests/godot/app/test_session.gd
 tests/godot/platform/test_lifecycle_audio.gd
 tests/e2e/                             # new godot-pwa.spec.ts plus affected flows
 playwright.godot.config.ts             # explicitly register new test filename
```

**Structure Decision**: Extend the existing browser adapter and session/UI rather than adding another shell or worker. Keep platform privileges outside GDScript frame dispatch and gameplay rules. New helper is justified by isolated permission/state tests; no framework or general service abstraction is needed.

## Phase 0 — Research decisions

Resolved in [research.md](research.md): missing Home entry, synchronous activation, fullscreen target and fallbacks, installation detection/help, export icon completeness, and lifecycle/cache ownership. No unresolved design clarification remains.

## Phase 1 — Design and validation

1. Add `home` session phase and Play transition, preserving existing selection behavior after Play and retry's retained duo. Home/reload clear selection and dispose run resources. Update tests that currently assume initial selection.
2. Add browser PWA state and selected interactive semantic buttons. Validate current generation, visibility, enabled status and uncancelled gesture before synchronous privilege calls. Forward Play exactly once without waiting for fullscreen completion. In editor mode, Play is an ordinary Godot button and platform actions are hidden.
3. Add installation help and explicit fullscreen controls to Home and safe pause/settings surfaces; hide redundant installation actions in installed mode. Keep guidance dismissible and route platform status through the existing bridge.
4. Prefer manifest fullscreen with standalone fallback; ship 192/512 PNG icons and a 180px Apple touch icon derived from current SVG sources, including suitable maskable artwork. Extend export identity, copy filters, inventory and precache together; preserve stable application identity and custom worker ownership.
5. Add fullscreen-exit interruption handling, resize/display-mode listeners and dynamic viewport styling. Never auto-resume or replay held input on restoration. Register listeners once and dispose them with adapter ownership.
6. Execute red–green–refactor per slice, then affected integration and release checks. Complete manual phone, offline, repeated-cycle and player evidence before acceptance.

[Data model](data-model.md) and [browser/UI contract](contracts/browser-pwa.md) define the state and boundaries. [Quickstart](quickstart.md) defines runnable validation and evidence requirements. FR-001 maps to layout tests; FR-002–003 to activation/fallback tests; FR-004–005 to install/export tests; FR-006 to lifecycle tests; FR-007 to existing offline/update/storage regressions plus installed-context checks.

## Complexity Tracking

No constitution violations or requested exceptions. Physical browser permissions and device acceptance cannot be proved by desktop simulation; this is an explicit validation dependency, not a gate waiver.
