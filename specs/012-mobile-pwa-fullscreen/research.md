# Research: Mobile PWA and Fullscreen

Date: 2026-10-16. Scope: feature 012 FR-001–007. Read-only browser integration research was delegated; repository tooling/export analysis was performed alongside it. All design unknowns are resolved below; physical acceptance remains pending.

## Entry and user activation

**Decision**: Add a lightweight Home/Play phase. Make only platform-action semantic buttons pointer-interactive and invoke privileged browser actions synchronously in validated genuine DOM activation handlers, before forwarding the ordinary Godot intent. Preserve cancellation and the existing 8px drag threshold; suppress compatibility-event duplicate activation.

**Rationale**: `game/app/run_session.gd` starts in `selecting`; `session_screen.gd` has no Play. `gesture_button.gd` emits on validated release, and frame-driven Godot processing is an unsuitable dependency for retaining browser activation. `web/semantics.ts` already projects controls and dispatches intents but uses pointer-transparent elements. Selective interactive projection provides one visible Godot button with one browser hit target, not a second onboarding screen. The spec's mistaken existing-Play assumption has been corrected.

**Alternatives considered**: Request on navigation (not generally permitted); request on every canvas touch (unrelated gestures and repeated prompts); change global Godot input buffering (broader risk); await a bridge round trip (may lose activation).

**Sources**: [Fullscreen standard](https://fullscreen.spec.whatwg.org/), [MDN requestFullscreen](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen). The standard is the normative browser constraint; pinned Godot 4.7.2 remains unchanged and the design avoids depending on version-specific engine fullscreen handling.

## Display and installation

**Decision**: Fullscreen the document root, encompassing canvas, semantics and boot UI. Prefer `display: fullscreen` in the generated manifest; accept the platform's standalone fallback. Detect installed launch using display-mode observations and the iOS standalone signal, independently of transient document fullscreen. Capture an available install offer and invoke it only from an explicit Install activation; otherwise provide browser-appropriate manual help. No native install prompt is guaranteed.

**Rationale**: The current manifest already uses stable root identity/start/scope and standalone mode. Installation and document fullscreen are distinct. Dismissed/denied requests must not block Play or be retried automatically. Browser/OS gesture and status areas may remain.

**Alternatives considered**: Canvas-only fullscreen excludes DOM semantics; forcing installation conflicts with PRD NFR-005; hardcoding one Safari installation instruction across OS versions is unreliable.

**Sources**: [Web App Manifest display](https://www.w3.org/TR/appmanifest/#display-member), [WebKit Home Screen apps](https://webkit.org/blog/13878/), [Safari 26 web-app behavior](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/).

## Exported assets and caching

**Decision**: Keep the custom export/worker pipeline. Derive PNG icon variants from existing SVGs and include all shipped variants in build identity, output copying, integrity inventory and precaching. Add Apple touch-icon metadata. Do not enable Godot's separate PWA exporter.

**Rationale**: `scripts/godot/export.ts` already emits a manifest, hashes shell/manifest/icons, inventories all output and injects the custom worker, but its icon filters accept SVG only. `export_presets.cfg` disables Godot's PWA generation intentionally. PNG variants improve mobile installation compatibility without changing branding or adding generative artwork. `web/main.ts` and `cache-client.ts` already verify readiness by build/context.

**Alternatives considered**: A second worker would compete for scope; treating install success as cache success would misrepresent offline readiness; copying PNGs without hashing them would leave build identity incomplete.

**Sources**: Repository export and cache code; [Apple web-app icon guidance](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html).

## Lifecycle, layout and testing

**Decision**: Add fullscreen-exit interruption to the existing app event handler and observe resize/display changes with owned listeners. Keep fullscreen optional in lifecycle safety. Reuse safe-area measurements and align canvas/semantic bounds to one viewport model; use dynamic viewport styling with fallback. Test new Home/session behavior and browser state using existing GUT/Vitest/Playwright tooling; physical phones verify actual permissions, install UI and layout.

**Rationale**: `game/app/main.gd` already interrupts on unsafe environment and context loss, clears input and pauses clocks/audio. `web/browser.ts` already manages resize/focus listeners and safe insets. Requiring fullscreen in `Lifecycle.safe()` would make the mandated fallback unplayable. Playwright's test-file list is explicit and must include the new suite. Old E2E flows assuming immediate selection need a shared Play-entry helper, while release tests must use real controls without test globals.

**Alternatives considered**: Reload on fullscreen exit destroys the run; automatic Resume risks unintended combat; desktop emulation alone cannot establish mobile acceptance. No new engine, dependency or persistent schema is justified.
