# Data Model: Mobile PWA and Fullscreen

All new platform state is document-local and disposable. Existing settings, content, run simulation and verified cache records remain authoritative.

## Session entry

Extend `RunSession.phase` with `home`. Initial/reloaded session and Home action enter `home` with cleared selection and no run resources. Valid Play enters the existing fighter-selection flow exactly once. Retry retains the selected duo and follows existing readiness/countdown; it does not return to Home. Platform outcomes cannot advance countdown or combat. Back from initial fighter selection returns Home; partner-selection Back retains existing behavior.

## PwaState

| Field | Values / rule |
| --- | --- |
| launchMode | browser, standalone, fullscreen-installed; distinguish from transient element fullscreen |
| fullscreenSupported | observed capability; capability does not imply permission |
| fullscreenActive | observed document fullscreen state, never optimistically set on request |
| requestState | idle, pending, active, denied, unsupported |
| automaticAttempted | false initially; set before first Play request; remains true until document reload |
| automaticSuppressed | true after exit or refused attempt; explicit retry remains allowed |
| installAvailability | installed, offer-available, manual-help; derive installed from launch mode or confirmed install event |
| guidance | empty string for none, readable fullscreen fallback text, or `install-help` for the instruction view |
| help | browser-appropriate installation instructions as readable text |
| Dismissal | represented by clearing guidance; automaticAttempted/automaticSuppressed prevent it reopening automatically; explicit help can reopen |

Relationships: browser adapter owns state and optional deferred install event; UI receives serializable state only. No promise, browser event object or DOM reference crosses into Godot.

Transitions: first eligible Play → pending → active or denied; unsupported → guidance without blocking Play. Active → observed exit → suppression plus interruption when a session is active. Explicit Enter fullscreen can retry from idle/denied/exited. Installation offer is consumed once; dismissal returns to manual help or a later browser-supplied offer. Installed mode suppresses redundant install UI. Display restoration never resumes gameplay.

## Activation and lifecycle events

An activation is identified by current UI generation, control ID and input gesture. Reject stale, hidden, disabled, cancelled, dragged, repeated-key and duplicate compatibility events before invoking any privileged action. Accept only the configured platform controls; ordinary gameplay controls remain canvas-owned. Resize invalidates gestures whose bounds have changed.

`pwaStatus` carries current serializable PwaState; `fullscreenExited` is an edge notification, not a permanent unsafe flag. Existing environment messages carry measured geometry/safe areas. New listeners are disposed with the adapter and reinitialization must not duplicate callbacks. Async completion from a disposed owner is ignored.

## Existing cache state

Keep the existing build identity and verified readiness/error/missing/corrupt state. An installed flag cannot set readiness. Browser and installed storage contexts independently verify the full cached build; errors remain nonblocking when runtime resources are usable.
