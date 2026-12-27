# Feature Specification: AWS Deployment

**Feature Branch**: `013-aws-deployment`

**Created**: 2026-10-18

**Status**: Draft

**Input**: User description: "I want to deploy this to AWS, ideally as a cloudfront/serverless stack. I have my own account and domain hosted in route53 so can use a custom url. I will auth to aws using IAM keys for deploying from my own laptop. CICD is out of this scope."

## Product Alignment *(mandatory)*

- **PRD references**: NFR-001–009, particularly NFR-005 (HTTPS and future AWS static hosting), NFR-006–007 (offline readiness and safe updates); AC-019–021; FR-060 and FR-068 (content budgets); SC-005–006 (acceptance and performance).
- **Included behavior**: Owner-operated provisioning and publishing from a laptop to the owner's AWS account, a custom HTTPS hostname in the existing Route 53 domain, repeatable releases, verification and recovery. CloudFront/serverless hosting is the owner's preferred direction; no continuously managed server or gameplay backend is required. This feature takes up the deployment work explicitly deferred by PRD NFR-005 without changing gameplay scope.
- **Deferred behavior**: CI/CD, hosted build runners, automated releases triggered by repository events, player accounts, gameplay backends, multiplayer, remote gameplay telemetry, domain registration/transfers and multiple deployment environments.
- **Provisional tuning**: No gameplay tuning changes. Infrastructure tooling, region, cache settings and resource choices belong to planning; the hostname and account are deployment configuration.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish from my laptop (Priority: P1)

As the owner, I want to deploy the game using my existing AWS account and domain so I can share a playable URL without maintaining a server.

**Why this priority**: A repeatable first deployment is the core requested capability.

**Independent Test**: Follow the deployment instructions from a laptop with the documented prerequisites, a release build and locally configured credentials; verify the resulting custom URL.

**Acceptance Scenarios**:

1. **Given** valid local IAM-key credentials and an existing hosted domain, **When** the owner supplies the account, deployment location and chosen hostname and follows the documented workflow, **Then** hosting is provisioned and the release is playable at that hostname over HTTPS without gameplay-code changes or a hosted build service.
2. **Given** an existing deployment, **When** the owner repeats the workflow with the same configuration and release, **Then** it reuses the deployment without duplicate hosting resources or changes to unrelated domain records.
3. **Given** missing permissions, invalid credentials, an incorrect account, an unavailable release or a conflicting hostname, **When** deployment is attempted, **Then** detected prerequisite failures identify the corrective action before publication; later failures identify incomplete work without reporting success.
4. **Given** the owner is preparing deployment, **When** they inspect the instructions and proposed changes, **Then** they can identify required permissions, target account/hostname, resources affected, recurring cost drivers and how to remove feature-owned resources while preserving the domain and unrelated resources.

### User Story 2 - Play from the custom URL (Priority: P1)

As a player, I want the shared URL to open the complete game securely on my phone, including installation and offline replay.

**Why this priority**: Infrastructure only delivers value if the hosted game remains fully playable.

**Independent Test**: Open the deployed hostname on both reference phones, complete a run/results/retry, install where supported, verify caching and repeat with networking disabled.

**Acceptance Scenarios**:

1. **Given** the deployed release, **When** a player opens the custom URL, **Then** the complete game loads without certificate or mixed-content warnings, and an HTTP visit redirects to HTTPS.
2. **Given** a supported mobile browser, **When** a player enters, installs where supported and plays, **Then** existing controls, fullscreen fallbacks, audio, interruption handling, results and retry remain usable without signing in.
3. **Given** verified complete caching in the current launch context, **When** the player closes the game and relaunches offline, **Then** a full run including audio, results and retry works; interrupted caching never claims offline readiness and missing required content offers actionable retry.

### User Story 3 - Update and recover a release (Priority: P2)

As the owner, I want to publish subsequent builds and restore a previous working release so players can continue playing when an update fails.

**Why this priority**: Repeatable maintenance makes the initial deployment usable beyond its first release.

**Independent Test**: Publish distinguishable releases A and B while a client plays A, simulate a failed publication, then restore A and check fresh and returning clients.

**Acceptance Scenarios**:

1. **Given** a working release A and a validated release B, **When** the owner publishes B, **Then** completion reports the release identity and verified URL; fresh online clients receive B after completion and returning clients receive a coherent update at the next safe between-run opportunity.
2. **Given** an active run or locked preparation/countdown on A, **When** B is published, **Then** the session remains usable without forced reloads or incompatible mixed-release assets, and updates respect the existing safe-update rules.
3. **Given** a failed upload or incomplete release, **When** publication fails, **Then** the previous working release remains available, the operation reports failure and the owner can retry without rebuilding the hosting stack.
4. **Given** B is live and A is retained, **When** the owner follows the documented rollback workflow, **Then** new online sessions receive A after completion and returning clients transition safely without requiring manual browser-data deletion. Offline clients continue using their verified cached release until reconnecting.

### Edge Cases

- Certificate/domain validation or hosting propagation is pending: report pending status and recovery steps, never premature success.
- A hostname already serves unrelated content: stop with an explicit conflict rather than overwrite it. Existing unrelated DNS records and the hosted zone remain intact.
- A deployment is interrupted after creating resources: report the partial state and support a rerun that reuses owned resources.
- A client reconnects with an older cached version after publication or rollback: preserve complete playable versions and apply updates only at safe boundaries.
- Required content is missing or has the wrong delivery behavior: verification fails rather than accepting a homepage-only deployment.
- Browser storage or audio is unavailable: preserve the existing nonblocking behavior; hosting does not add a new gameplay dependency.

## Requirements *(mandatory)*

### Functional Requirements

IDs below are feature-local; PRD references retain their original meaning.

- **FR-001**: The owner MUST be able to provision and publish repeatably from a laptop into their own AWS account without CI/CD or a continuously managed game server. CloudFront/serverless is the preferred hosting direction to evaluate in planning. (Story 1.1–2; PRD NFR-005)
- **FR-002**: Deployment MUST support one configurable custom hostname in the owner's existing Route 53 hosted zone, valid HTTPS and HTTP-to-HTTPS redirection, preserving unrelated records and resources. (Stories 1.1–3, 2.1)
- **FR-003**: The workflow MUST support locally configured IAM access keys, document the permissions needed for provisioning and release operations, and keep credentials out of tracked files, published content and command output. Players MUST NOT receive AWS credentials or require authentication. (Stories 1.1, 1.4, 2.2)
- **FR-004**: Before changes, the owner MUST be able to review the target account, hostname and affected resources; prerequisite and ownership conflicts MUST produce actionable errors. Completion MUST distinguish pending, failed and verified successful states and identify the release and URL. (Stories 1.3–4, 3.1; edge cases)
- **FR-005**: Publishing MUST deliver the complete validated web release, including required game assets, installation/offline resources and distributed credits, without exposing source art, test fixtures, local configuration or secrets. Verification MUST cover required assets and browser execution, not only a successful homepage response. (Stories 1.1, 2.1–3; PRD FR-060, FR-068, NFR-005–007)
- **FR-006**: A release update MUST preserve a coherent playable version for active clients, including preparation/countdown, and respect existing between-run update and verified-cache rules. A failed publication MUST preserve the working release and permit retry. (Story 3.1–3; PRD FR-047, NFR-006–007)
- **FR-007**: The owner MUST be able to identify the live release and restore at least the immediately preceding successful release using documented local operations, including safe handling of returning cached clients. (Story 3.4)
- **FR-008**: The deployed game MUST preserve existing mobile browser, optional installation, complete offline replay, loading/retry and audio/storage failure behavior without gameplay-code changes to accommodate hosting. (Story 2; PRD NFR-001–009)
- **FR-009**: Documentation MUST cover prerequisites, configuration, first deployment, subsequent publication, verification, partial-failure recovery, rollback, resource removal and recurring cost drivers. Removal instructions MUST distinguish feature-owned hosting resources from the pre-existing domain and hosted zone. (Stories 1.3–4, 3.3–4)

### Mobile Quality and Validation *(mandatory)*

Define the following procedures before implementation and record build identity and OS/browser versions with results. This specification records required validation, not completed runtime acceptance.

- **Touch and presentation**: On iPhone 12/Safari and Pixel 6/Chrome, open the deployed URL in tab and installed modes where supported. Exercise selection, simultaneous movement/action, cancellation, safe areas, resizing and fullscreen fallbacks, with muted audio, shake disabled and reduced motion. Hosting must preserve existing behavior. (FR-008; PRD NFR-001–003)
- **Interruptions**: During a hosted run, background the app, lose focus and rotate; verify frozen gameplay/animation/audio/active time, cleared input and explicit Resume, then finish/results/retry. (FR-008; PRD NFR-003–004)
- **Delivery and resilience**: Run Story 2.3 and Story 3 on both phones, including installed cold offline launch, interrupted caching, unavailable audio/storage and updates during preparation/countdown and gameplay. Observe complete asset delivery and safe transition after publication and rollback. (FR-005–008; PRD AC-019–021, NFR-005–009)
- **Performance**: Profile full hosted runs including the busiest encounter on both reference phones, recording frame pacing, stalls and sustained-play behavior against PRD NFR-002 / SC-006. Audit the actual release against FR-060 / FR-068 content budgets, reporting engine overhead, compressed download and cached size separately. Existing five-player gameplay gates remain required for overall MVP acceptance; hosting adds no new combat or balance evaluation. (FR-005, FR-008)
- **Automated regression**: Use meaningful failing tests before implementing account/configuration validation, resource ownership boundaries, release completeness, credential exclusion, publication failure/retry and rollback behavior. Verify delivery and safe cached-client updates through integration checks; device procedures supplement these checks. (FR-001–009)

### Key Entities

- **Deployment configuration**: Owner-selected account, deployment location, existing hosted zone and custom hostname; secrets remain external local credentials.
- **Release**: Identifiable complete playable build, validation outcome and publication status; related to its predecessor for recovery.
- **Deployment**: Owned hosting resources and URL, currently published release and retained previous successful release; distinct from the owner's pre-existing domain resources.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner completes first deployment using only the documented laptop workflow and supplied configuration; repeating it twice creates no duplicate hosting resources and changes no unrelated domain records.
- **SC-002**: On both reference phones, the custom URL supports a complete online run/results/retry and, after verified caching, a cold offline run/results/retry in tab and installed modes where supported, with zero certificate or mixed-content warnings.
- **SC-003**: One A-to-B release exercise and one B-to-A recovery exercise succeed for both fresh and returning online clients, with zero forced interruptions during active play or locked preparation/countdown and no manual browser-data clearing.
- **SC-004**: Invalid credentials, insufficient permissions, conflicting hostname and interrupted publication each yield an actionable failure or pending outcome, never false success; an existing working release remains available during failed publication.
- **SC-005**: The release audit finds zero credentials, local configuration files, source-art files or test fixtures in published content, and both reference phones satisfy existing PRD performance and content-budget gates.

## Assumptions

- A single public production deployment and one hostname are sufficient. The owner supplies the exact hostname, existing hosted zone, account and deployment location during setup; these values need not be chosen to specify the feature.
- The owner controls the AWS account and domain and can configure appropriate IAM-key permissions locally. No credentials are requested or used during specification.
- The existing releasable web build is the deployment input. Hosting preserves its current application behavior and dependency versions; no new runtime backend is introduced.
- Infrastructure tooling and detailed AWS resource design are deferred to planning, while retaining the owner's CloudFront/serverless preference. No specific traffic forecast or spending cap has been provided; operating cost drivers must be documented without inventing a budget.
- Initial setup depends on connectivity and external domain/certificate/hosting readiness. Completion is based on verified readiness, not an assumed fixed propagation time.
- Cached offline clients cannot receive a new release until reconnecting. Existing browser data and settings stay local; cross-domain data migration is out of scope.
- Reference phones and account access are implementation-validation dependencies. Existing missing device/player evidence remains visible and is not waived by successful deployment.
