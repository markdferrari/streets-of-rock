# Browser/PWA and UI Contract

Applies to feature FR-001–007; state definitions are in [data-model.md](../data-model.md). Extend the internal version-1 browser bridge additively; no remote API is introduced.

## User interface

- Home exposes Play, Settings, credits and optional installation help. Play enters existing fighter selection. Installed Home omits redundant installation actions.
- Use stable descriptor IDs `play`, `enter-fullscreen`, `install-app`, `install-help` and `close-install-help` for new actions. Only privileged-action buttons need pointer-interactive DOM projections; retain ordinary canvas ownership elsewhere.
- Godot draws visible controls; semantic projections match bounds and accessible labels. Actual DOM click/keyboard handling validates current descriptor/generation before invoking privilege. Movement over 8px, cancellation, release outside, disabled/hidden controls and held-key repetition do not activate. Touch and compatibility click must produce one Play intent.
- Call root `requestFullscreen()` synchronously on first eligible Play or explicit Enter fullscreen, before any await or frame round trip. Do not fullscreen canvas alone. Forward Play exactly once irrespective of unsupported/refused outcome; promise handling changes guidance only.
- Installation prompt invocation follows the same synchronous gesture rule. Consume a stored browser offer at most once; cancellation leaves Play usable. Manual help names the supported browser path and can be dismissed. Embedded-browser help may advise opening Safari/Chrome but must not block play.
- Show explicit Enter fullscreen in supported browser mode on Home and pause/settings surfaces. Exiting or declining fullscreen suppresses automatic requests for the document session. Resume itself does not force fullscreen.

## Bridge messages and ownership

- Initialization snapshot adds `pwa` state. Optional defaults in editor mode mean browser unavailable, no install/fullscreen actions; Play works normally.
- `pwaStatus` publishes current state after display, permission or installation changes. Retain the latest state until bridge initialization, as existing cache statuses do.
- `fullscreenExited` fires once on active-to-inactive document fullscreen transition. App handling interrupts running/countdown sessions, freezes relevant clocks/animation/audio and clears pending/held inputs. No event may resume the session.
- Environment geometry refreshes after fullscreen, window/visual viewport resize and orientation changes. Canvas, Godot layout and semantic projection use consistent dimensions and offsets; avoid counting safe-area padding twice.
- Platform state changes invalidate affected UI render keys so labels/actions actually refresh. Control generations and disposal rules remain enforced.
- Own display-mode, fullscreen, install and viewport listeners within adapter lifetime. Reinitialization/disposal removes listeners and invalidates late promises; no per-frame polling or local-storage requirement.

## Export contract

Keep manifest `id`, `start_url` and `scope` at `/` for the existing root-hosted deployment. Set preferred display to fullscreen, relying on standards fallback to standalone; retain landscape preference. Ship recognisable 192px and 512px PNG icons plus a maskable variant and 180px Apple touch icon, derived from existing SVG artwork. Include appropriate image dimensions/types/purposes, shell touch-icon link and installed-app metadata.

Hash every shipped icon in build identity; copy it into output before inventory calculation and include it in integrity verification/precache. Manifest, shell, icons and help required offline belong to the same release. Retain the one custom `/sw.js` registration and existing between-run update protocol. Godot PWA export remains disabled. Installation alone never claims offline readiness.

## Required evidence

Automated: synchronous invocation ordering, valid/invalid gestures, exactly-once Play, denial/unsupported fallback, installed suppression, stale callbacks, exit interruption, export metadata/assets/integrity and existing cache/update regressions. Device: real install/fullscreen behavior, safe areas, audio gesture interaction, offline cold launch, repeated cycles and complete-run performance. Test doubles cannot count as physical acceptance.
