# Feature Specification: Mobile PWA and Fullscreen

**Feature Branch**: `012-mobile-pwa-fullscreen`

**Created**: 2026-10-16

**Status**: Draft

**Input**: User description: "I want this to be treated as a PWA on mobile. When opened in a browser we need to go full screen"

## Product Alignment *(mandatory)*

- **PRD references**: NFR-001–009, US-004 / AC-019–020, SC-005–006; constitution principles II–V and Product and Technical Constraints.
- **Included behavior**: Mobile installation, immersive launch, browser fullscreen entry, usable fallback, and safe transitions across browser and installed play. This refines the existing PWA requirement without making installation compulsory.
- **Deferred behavior**: Native packaging, app-store distribution, push notifications, accounts, deployment provisioning, new gameplay, and changed asset budgets.
- **Provisional tuning**: Wording and placement of installation help may be refined through device checks; the behaviors below are obligations.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open the game and play fullscreen (Priority: P1)

As a mobile player opening a game link, I want the game to use the available screen and enter fullscreen with my first Play action so browser controls do not occupy the play area.

**Why this priority**: This is the requested browser entry experience.

**Independent Test**: Open a fresh browser tab on each reference phone, tap Play, and verify the supported fullscreen behavior or usable fallback before continuing through selection and gameplay.

**Acceptance Scenarios**:

1. **Given** a mobile browser tab, **When** the homepage opens, **Then** the game fills the available viewport with essential content inside safe areas and no page scrolling needed to reach Play.
2. **Given** browser fullscreen is supported and allowed, **When** the player taps Play, **Then** fullscreen entry is requested by that same interaction, the existing selection flow continues, and the entire game interface occupies fullscreen rather than only the scene.
3. **Given** fullscreen is unsupported or refused, **When** the player taps Play, **Then** selection and play remain available in the tab, with dismissible guidance describing available fullscreen or home-screen options and no repeated blocking prompts.
4. **Given** the player intentionally exits fullscreen, **When** they continue using the game, **Then** it does not force fullscreen again; a visible Enter fullscreen action permits a deliberate retry where supported.

### User Story 2 - Install and launch like an app (Priority: P1)

As a returning player, I want to add Streets of Rock to my home screen and launch into an immersive game without ordinary browser navigation bars.

**Why this priority**: Installation provides the app-like mobile experience and a supported alternative to tab fullscreen.

**Independent Test**: Install from each supported mobile browser, close the game, then launch from its home-screen icon.

**Acceptance Scenarios**:

1. **Given** an uninstalled game, **When** the player opens installation help from Home, **Then** they see actionable instructions appropriate to their browser, can use an installation offer where available, and can dismiss help and play without installing.
2. **Given** installation succeeds, **When** the player launches its recognisable Streets of Rock icon, **Then** the correct game homepage opens without ordinary browser address/navigation bars, using the most immersive supported installed mode.
3. **Given** an installed launch, **When** the player completes selection, a run, results and retry, **Then** those screens stay in the installed app experience and redundant installation prompts do not appear.
4. **Given** verified complete caching in that launch context, **When** the player closes the app, disables networking and relaunches, **Then** selection, a full run including audio, results and retry work offline. Installation alone does not claim offline readiness.

### User Story 3 - Keep control through display changes (Priority: P2)

As a player, I want fullscreen changes and mobile interruptions to preserve readable controls and safe gameplay.

**Why this priority**: Immersion must remain usable during normal phone and browser transitions.

**Independent Test**: During active combat, exit fullscreen, rotate the phone, switch apps, return and explicitly resume; repeat with movement and attack held.

**Acceptance Scenarios**:

1. **Given** active gameplay, **When** fullscreen exits, focus is lost, the page is hidden or portrait orientation occurs, **Then** gameplay, animation, active time and audio pause, held and pending inputs clear, and explicit Resume is required after returning to a playable landscape view.
2. **Given** paused gameplay after an interruption, **When** landscape or fullscreen is restored, **Then** combat stays paused until Resume and no elapsed background time advances the run.
3. **Given** any supported display mode, **When** browser bars resize the viewport or fullscreen changes, **Then** controls and HUD remain reachable inside safe areas without clipping; simultaneous movement and action still work after Resume.

### Edge Cases

- Refused fullscreen requests and unavailable installation offers must leave Play usable; retry requires a deliberate action.
- Embedded browsers without installation/fullscreen support provide dismissible advice to open the game in Safari or Chrome.
- Portrait launch displays the rotate prompt; fullscreen availability does not bypass landscape requirements or require successful orientation locking.
- Browser/OS status or gesture areas may remain in installed mode; essential content must avoid them.
- Returning from installation prompts during a run follows the normal interruption rules; help is normally accessed from Home.
- Cleared caches or separate browser/installed storage must not inherit an unverified offline-ready claim. Missing required content provides actionable retry.
- Repeated Home, retry, fullscreen and app-switch cycles must not accumulate duplicate prompts, handlers, held inputs or retained resources.

## Requirements *(mandatory)*

### Functional Requirements

Feature-local IDs below refine PRD NFR-001–009; they do not replace PRD IDs.

- **FR-001**: On mobile browser launch, the game MUST fill the available viewport and keep Home, selection, gameplay, pause and results usable within landscape safe areas. (Story 1.1; 3.3; PRD NFR-003)
- **FR-002**: The first Play interaction in a browser session MUST request fullscreen where supported and allowed, without an additional mandatory tap solely for fullscreen. Already immersive installed launches MUST proceed directly. (Story 1.2; 2.2; PRD NFR-001, NFR-005)
- **FR-003**: Unsupported, refused or failed fullscreen entry MUST preserve browser play and offer dismissible, truthful guidance. Exiting fullscreen MUST suppress automatic re-entry for that session; supported tabs MUST expose a deliberate Enter fullscreen action. (Story 1.3–4; PRD NFR-001, NFR-005)
- **FR-004**: Players MUST be able to install the game where supported, with a recognisable game name/icon and browser-appropriate help accessible from Home. Installation MUST remain optional. (Story 2.1–2; PRD NFR-005)
- **FR-005**: Installed launches MUST open the game homepage in the most immersive supported mode, without ordinary browser navigation bars, and retain that experience throughout selection, run, results and retry. Installed sessions MUST omit redundant installation prompts. (Story 2.2–3; PRD NFR-001, NFR-005)
- **FR-006**: Display-mode changes MUST preserve layout and touch usability. Fullscreen exit during a run MUST pause and clear input; background, focus and orientation changes MUST retain explicit-resume behavior and freeze active time, animation and audio. (Story 3.1–3; PRD NFR-003–004)
- **FR-007**: Browser and installed modes MUST preserve complete verified offline replay, actionable loading/cache failures, safe between-run updates, and playable defaults when audio or local storage is unavailable. Offline readiness MUST be verified independently for the current launch context. (Story 2.4; edge cases; PRD NFR-006–009)

### Mobile Quality and Validation *(mandatory)*

Before implementation, use these manual procedures on iPhone 12/Safari and Pixel 6/Chrome, recording build identity and OS/browser versions. Device evidence remains required; this specification does not claim runtime acceptance.

- **Touch and presentation**: Exercise Stories 1–3 in tab and installed modes, inspect all screens at actual phone size, test both landscape orientations, browser-bar resizing and simultaneous movement/action with cancellation. Verify essential cues with audio muted, shake disabled and reduced motion enabled. Map to FR-001–006 and PRD NFR-001–003; preserve existing combat readability requirements.
- **Interruption**: Hold movement/action while exiting fullscreen, rotating, switching apps and returning; verify frozen gameplay/animation/audio/active time, cleared input and explicit Resume. Repeat five cycles including Home and retry, checking resource retention and duplicate UI. Map to FR-006 and PRD NFR-004.
- **PWA and resilience**: Perform installation and cold offline launch through a full run/results/retry in each launch context after verified caching. Also interrupt caching, deny fullscreen, disable audio/storage and stage an update during a run; verify actionable failures, truthful status and updates only between runs. Map to FR-003–007 and PRD NFR-005–009 / AC-019–020.
- **Performance and players**: Profile the complete build through the busiest encounter on both phones using PRD NFR-002 / SC-006, retaining existing content/download budgets. Record frame pacing, stalls and sustained behavior. Use five players to evaluate entry and installation guidance (SC-004 below); existing PRD gameplay evaluation gates remain applicable to overall MVP acceptance.
- **Automated regression**: Before changing automatable behavior, write and observe failing tests for allowed/refused/unsupported entry, intentional exit and explicit retry, installed prompt suppression, display transitions, input clearing and pause state, readiness truthfulness and loading failures. Real fullscreen permission UI, installation, safe-area ergonomics and device performance additionally require the manual checks above.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On both reference phones, 100% of tested supported-and-allowed tab launches enter fullscreen from the first Play tap without an extra mandatory fullscreen tap; every unsupported/refused test still reaches playable selection.
- **SC-002**: On both reference phones, installation and home-screen relaunch succeed, and all five core screens (Home, selection, gameplay, pause, results) remain usable without ordinary browser navigation bars in installed mode.
- **SC-003**: Five consecutive interruption/display-change cycles per reference phone produce zero stuck inputs, unintended resumes, hidden essential controls or background-time advances.
- **SC-004**: At least four of five players reach fullscreen or the supported installed experience using only in-game guidance, and all five can choose browser play without installation.
- **SC-005**: Each reference phone completes a cold offline launch, full run, results and retry in both tab and installed contexts after successful caching; all tested incomplete-cache cases avoid false readiness claims.
- **SC-006**: Full-run device evidence meets the existing PRD performance gate (60 fps target, minimum 30 fps in the busiest encounter), with no new breach of established content/download budgets.

## Assumptions

- “Go full screen” means the most immersive browser-permitted experience: fullscreen from the first Play tap in supported tabs, and fullscreen or standalone home-screen launch where supported. A page cannot guarantee removal of all browser/OS UI on initial navigation.
- Repository inspection during planning found that the current build opens directly into selection. This feature adds a lightweight Home screen with Play as the entry into selection; installation remains optional, no additional fullscreen onboarding step is required, and gameplay timing is unchanged.
- Installation availability and display behavior depend on the browser/OS. Platform restrictions are handled through FR-003 and FR-005 rather than blocking play.
- Browser fullscreen requires user activation; see [MDN fullscreen requirements](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen). Home-screen web-app behavior is documented by [WebKit](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/). These sources inform the platform boundary, not an implementation prescription.
- Acceptance depends on the existing complete playable build, a secure hosted test origin, and access to the two reference phones. Initial installation/caching requires connectivity; retained caches are a condition of offline replay.
- No existing plan or tasks for this new feature exist yet. Planning must inspect current PWA behavior and retain existing implementation and pinned versions where they satisfy these outcomes.
