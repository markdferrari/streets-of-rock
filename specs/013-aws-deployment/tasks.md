# Tasks: AWS Deployment

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [CLI contract](contracts/deployment-cli.md), [delivery contract](contracts/delivery.md), [quickstart.md](quickstart.md).

**Branch**: `013-aws-deployment`

**Tests**: TDD is required by AGENTS.md, the constitution and the feature specification. Observe meaningful failures before the corresponding implementation, then run the narrow passing tests and refactor. Capture commands/results in `specs/013-aws-deployment/validation/tdd.md`. Documentation-only tasks need consistency review. Quickstart Q5 defines manual procedures before implementation; device evidence is additional to automated checks.

**Format**: `- [ ] Tnnn [P?] [USn?] Description with file paths`. Paths are repository-relative. `[P]` denotes independent files/work at the indicated dependency boundary, not permission to skip predecessors or automatically spawn agents. All tasks start unchecked.

## Phase 1: Setup

**Purpose**: Establish reproducible local work without accessing credentials or provisioning AWS during setup.

- [X] T001 Confirm the feature branch and preserve existing edits; record pinned tool availability, applicable baseline checks and account/device dependencies in `specs/013-aws-deployment/validation/baseline.md`, using `package.json`, `godot-engine.lock.json` and quickstart prerequisites. Establish `specs/013-aws-deployment/validation/tdd.md` for subsequent red/green evidence and reference Q5 rather than copying its manual procedures. Do not change dependency versions or print credential files. (FR-001, FR-003, FR-008)

## Phase 2: Foundational Prerequisites

**Purpose**: Shared configuration, immutable delivery and test infrastructure. Complete this phase before story implementation.

- [X] T002 Write and observe failing configuration/AWS-boundary tests in `tests/tooling/deploy.test.ts`: explicit expected account/profile/regions, hostname and public-zone validation, forbidden secret fields, conflicting ambient credentials, argument-array invocation, sanitized errors, command result/exit-code shapes, and rejected inputs making no mutation calls. Use fake AWS responses, never real credentials. (FR-001–004)
- [X] T003 Implement the configuration and thin AWS adapter in `scripts/deploy/config.ts` and `scripts/deploy/aws.ts`, with shared result types used by `scripts/deploy/cli.ts`; add `infra/aws/deployment.example.json`, ignore `.deploy/` in `.gitignore`, and wire `deploy` in `package.json`. Pass T002 without provisioning resources or introducing new packages. (FR-001–004, FR-009)
- [X] T004 Write and observe failing immutable-release regressions in `tests/tooling/export.test.ts`, `tests/tooling/release-audit.test.ts` and `tests/platform/worker.test.ts`: absolute versioned shell/manifest/icon references, inventory exclusion of mutable aliases, deterministic nonrecursive identity, release-bound navigation/repair, stable root PWA identity, worker imports and cache-policy registration. Include rejection of mixed-build inventory entries and test/diagnostic output. (FR-005–008; PRD NFR-005–007)
- [X] T005 Extend `scripts/godot/export.ts` and `scripts/audit-build.ts` to generate/audit the complete immutable release including worker, shell, manifest and icons, preserve root aliases for local preview, retain existing identity rules and engine/content accounting, and reject unknown/source/test/local-secret output including packed content. Pass the export/audit portion of T004. (FR-005–008; PRD FR-060, FR-068)
- [X] T006 Update `web/sw.ts` and `web/main.ts` to use the immutable navigation shell and repair URLs, register root `/sw.js` with `updateViaCache: 'none'`, preserve natural activation and between-run instructions, and keep mismatched cache readiness false without blocking online play. Pass T004 worker tests and affected existing platform tests; do not alter Godot simulation or force activation. (FR-006–008; PRD NFR-006–009)
- [X] T007 Add a two-release routing/fault fixture in `tests/e2e/fixtures/deployment-server.ts` and `playwright.deploy.config.ts`; wire `test:e2e:deploy`, local deployment coverage in the full test command in `package.json`, and config typechecking in `tsconfig.json`. Default to localhost with real workers; explicit `SOR_DEPLOY_URL` hosted mode must be read-only, skip local-server startup and reject invalid URLs. Hosted cases stay skipped in ordinary full tests. Use the fixture for the story regressions below. (FR-004–008)

**Checkpoint**: Audited immutable exports and platform behavior pass their focused tests; no hosting is required yet. Configuration and publication metadata follow the data model.

## Phase 3: User Story 1 — Publish from My Laptop (Priority: P1)

**Goal**: Review, provision and publish a complete release to the owner's custom HTTPS hostname using local IAM-key authentication.

**Independent test**: Quickstart Q1–Q2: configure the local profile, provision both stacks, publish and verify the complete game, then repeat infrastructure review twice without duplicate resources or unrelated DNS changes. Invalid prerequisites must fail actionably before publication.

### Tests first

- [X] T008 [P] [US1] Add failing infrastructure/routing contract tests in `tests/tooling/deploy-infra.test.ts` for private S3/OAC, scoped read paths excluding operations records, certificate region, external zone ownership, aliases, termination protection/retention, zero-TTL root versus immutable headers, exact URI rewriting, missing-file errors and initial 503. Execute generated function code with representative events instead of testing only template string snapshots. (FR-001–005)
- [X] T009 [P] [US1] Extend `tests/tooling/deploy.test.ts` with failing first-deployment cases covering certificate-before-hosting reviews, account/ownership checks, no-change reruns, receipt binding, missing permissions, audited stage/read-back, immutable collisions, publication wrapper identity, constrained promotion, bounded pending states and truthful success only after verification. (FR-001–005, FR-009)
- [X] T010 [P] [US1] Add failing first-release and read-only hosted smoke cases in `tests/e2e/deployment.spec.ts` using T007: custom-root game boot, all required asset retrieval, root worker/manifest identity, wrong MIME or missing payload preventing success, and complete engine entry rather than homepage-only success. (FR-002, FR-005)

### Implementation and validation

- [X] T011 [US1] Create `infra/aws/certificate.template.json` and `infra/aws/hosting.template.json` with the planned certificate/hosting split, existing-zone aliases, private retained bucket/OAC, ownership tags, CloudFront cache/response policies and AutoPublish function selecting build/publication. Match T008, including no selected release and origin denial of private operations records; preserve unrelated domain resources. (FR-001–005)
- [X] T012 [US1] Implement `check`, infrastructure `review`/`apply` and initial `status` in `scripts/deploy/cli.ts` using `scripts/deploy/aws.ts`: verify account/zone/ownership, review exact change sets, persist nonsecret bound receipts, reject stale inputs, enable termination protection, handle no-change and pending certificate/stack states, and reuse owned resources on retry. Pass corresponding T009 cases. (FR-001–004)
- [X] T013 [US1] Implement `stage` and release/publication validation in `scripts/deploy/release.ts`: accept only audited production allowlists, verify existing object bytes before reuse, reject collisions, upload/read back complete immutable objects with MIME metadata, and stage unique wrapper bytes plus private publication history. Preserve live selection on every stage failure; retain all published objects. Pass corresponding T009 cases. (FR-003–006)
- [X] T014 [US1] Implement complete hosted `verify` in `scripts/deploy/release.ts` and wire the smoke path in `tests/e2e/deployment.spec.ts`: check LIVE code, deployed status, root/worker identities, HTTPS redirect, decoded inventory hashes, MIME/encoding/cache headers, missing-object errors and denied private paths; invoke read-only browser smoke. Pass T010 and reject incomplete verification. (FR-002, FR-004–005)
- [X] T015 [US1] Implement `review-publish` and `publish` in `scripts/deploy/cli.ts` and `scripts/deploy/release.ts`: use previous-template updates changing only selected build/publication, recheck receipt/stage/prior selection, reject concurrent or unrelated changes, wait boundedly, call T014 verification and distinguish pending/failure/verified. Replaying an executed receipt reconciles instead of republishing. Pass remaining first-deployment T009 cases. (FR-001, FR-004–006)
- [X] T016 [US1] Document provisioning/publication IAM permissions in `infra/aws/permissions.md` and first setup/publication in `README.md`; explain required wildcard actions, local profile setup without exposing keys, certificate region, expected account, cost drivers, retained storage and review/apply boundaries. Align examples with `contracts/deployment-cli.md` and quickstart Q1–Q2; preserve pins and exclude CI/CD. (FR-003–004, FR-009)
- [ ] T017 [US1] Execute Q1–Q2 with owner-provided local configuration when AWS access is available; record exact CLI/tool/build/publication identities, DNS ownership preservation, two no-change repetitions, full HTTPS/asset/browser verification and actual transfer/decoded size evidence in `specs/013-aws-deployment/validation/us1.md`. Run negative cases with mocks/local fixtures rather than damaging unrelated live DNS. If access is absent, record the exact dependency and leave this task incomplete while continuing independent local work. (FR-001–005; SC-001, SC-004–005)

**Checkpoint**: First-publication increment works independently of rollback. This is the suggested MVP delivery slice, not acceptance of all mobile/offline or full feature requirements.

## Phase 4: User Story 2 — Play from the Custom URL (Priority: P1)

**Goal**: Preserve complete mobile-browser, installed and offline play on the deployed release.

**Independent test**: Against a published release, complete online run/results/retry, install where supported, then cold-launch and finish/retry offline on both reference phones; exercise loading, storage/audio and interruption failures without false readiness.

### Tests first

- [ ] T018 [P] [US2] Add failing hosted-delivery integration regressions in `tests/e2e/deployment.spec.ts` for full cached launch, interrupted/corrupt caching, exact immutable repair, missing content, root installed identity, nonblocking storage/audio failures and preserved interruption/input clearing. Reuse existing game/offline test helpers rather than copying a second gameplay suite. (FR-008; PRD NFR-001–009)
- [X] T019 [P] [US2] Add failing delivery verification cases in `tests/tooling/deploy-http.test.ts` for decoded-versus-transferred lengths/digests, eligible/ineligible compression, correct WASM/PCK/worker/manifest MIME, root no-store overriding immutable origin metadata and missing paths never returning the shell. (FR-005, FR-008; SC-005)

### Implementation and validation

- [ ] T020 [US2] Fix delivery/platform integration failures exposed by T018–T019 in `scripts/deploy/release.ts`, `infra/aws/hosting.template.json`, `web/main.ts` and `web/sw.ts`, retaining existing gameplay, worker activation, local preview compatibility and truthful offline readiness. Pass both new slices and affected existing release/offline suites; avoid unrelated UI or engine changes. (FR-005, FR-008)
- [ ] T021 [US2] Execute quickstart Q5 functional/device procedures on iPhone 12/Safari and Pixel 6/Chrome; record tab/installed online and cold offline full run/results/retry, safe areas/input cancellation, muted/reduced-motion cues, lifecycle/explicit Resume, five repeated cycles and nonblocking failure results in `specs/013-aws-deployment/validation/mobile.md` with exact build/OS/browser identity. Missing devices remain an explicit uncompleted dependency. (FR-008; SC-002; PRD NFR-001–009)
- [ ] T022 [US2] Profile the complete hosted build on both reference phones through the busiest encounter and sustained play; record frame pacing, stalls/resource retention and PRD NFR-002 / SC-006 results in `specs/013-aws-deployment/validation/performance.md`, alongside audited 30 MiB content/16 MiB content-file budgets, separate engine and actual transfer/cache accounting. Preserve existing five-player evidence status; this task does not invent or waive gameplay acceptance. (FR-005, FR-008; SC-005)

**Checkpoint**: US2 can be evaluated against any US1-published build, without requiring rollback implementation. Automated/emulated passes do not establish physical-device acceptance.

## Phase 5: User Story 3 — Update and Recover a Release (Priority: P2)

**Goal**: Publish B while A remains playable, then restore A through safe worker activation with no manual browser-data deletion.

**Independent test**: Quickstart Q3–Q4: exercise A→B→A with active/waiting workers, two windows, offline clients, failed staging and interrupted promotion; verify fresh clients and returning clients after closing all old controlled windows.

### Tests first

- [X] T023 [P] [US3] Extend `tests/tooling/deploy.test.ts` with failing update/recovery cases: stale/concurrent selection, interrupted upload, pending promotion that may already be live, failed verification, status reconciliation, verified restoration, immutable retained builds and new publication wrapper bytes for rollback to an earlier build. Assert failed staging never mutates live routing and ambiguous promotion never falsely reports A unchanged. (FR-004, FR-006–007)
- [ ] T024 [P] [US3] Extend `tests/e2e/deployment.spec.ts` with failing real-worker A→B→A cases using the local fixture: active A, active B, waiting B, no controller, two tabs, offline/reconnecting clients, deliberately mixed edge responses and A asset repair after B publication. Verify no interruption during preparation/countdown/running/paused states, truthful mismatched readiness, natural activation and settings retention without clearing browser data. (FR-006–008; PRD FR-047, AC-021)

### Implementation and validation

- [X] T025 [US3] Implement complete reconciliatory `status`, `review-rollback` and `rollback` in `scripts/deploy/cli.ts` and `scripts/deploy/release.ts`; restore retained build bytes with a fresh publication ID, bind reviews to actual remote state, and use the same propagation/verification path as publication. Handle retries and partial operations without deleting published content; pass T023. (FR-004, FR-006–007)
- [ ] T026 [US3] Resolve worker/publication race failures from T024 in `web/main.ts`, `web/sw.ts`, `scripts/godot/export.ts` and publication wrapper generation in `scripts/deploy/release.ts`; preserve stable app identity, exact immutable navigation/repair, no install-time active-cache cleanup, no forced activation/reload and existing between-run close-all-windows guidance. Pass T024 and affected worker/offline regressions. (FR-006–008)
- [X] T027 [US3] Update `README.md` with status/pending recovery, review/rollback commands, retained release costs and the close-all-controlled-windows update boundary; align `specs/013-aws-deployment/quickstart.md` with implemented commands and explain why an interrupted promotion does not prove the old selection stayed live. (FR-004, FR-006–007, FR-009)
- [ ] T028 [US3] Execute quickstart Q3–Q4 release and recovery exercises with the available AWS deployment, using local fixtures for destructive fault injection; record A/B/publication IDs, command results, fresh/returning client behavior and recovered pending operations in `specs/013-aws-deployment/validation/us3.md`. No publication succeeds solely from stack/upload completion. Mark unavailable account evidence incomplete. (FR-004, FR-006–007; SC-003–004)
- [ ] T029 [US3] Repeat Q3 on both reference phones in tab/installed contexts, including a waiting newer worker, active play/countdown, closing all game windows, cold offline retention and rollback without manual browser-data clearing; append results and version identities to `specs/013-aws-deployment/validation/mobile.md`. Leave missing real-device evidence visible. (FR-006–008; SC-003)

**Checkpoint**: First deployment, hosted play and recovery are independently evidenced against their prerequisites; only complete evidence supports feature acceptance.

## Phase 6: Polish and Cross-Cutting Validation

- [X] T030 Write and observe failing removal contract tests in `tests/tooling/deploy.test.ts` for `review-remove`, `remove` and `purge-retained`: exact owned-resource inventory, stale receipts, explicit hostname/bucket confirmation, termination protection sequencing, retained bucket charges, preserved zone/unrelated/shared validation records and refusal to purge unowned resources. Tests must never delete real resources. (FR-009)
- [X] T031 Implement reviewed removal and separate retained-bucket purge in `scripts/deploy/cli.ts` and `scripts/deploy/aws.ts`; document ordering, preserved resources, ownership ambiguity and costs in `README.md` and `infra/aws/permissions.md`. Pass T030 and validate quickstart Q6 removal review; actual destruction is an explicit owner operation, not an automatic acceptance step. (FR-003–004, FR-009)
- [ ] T032 Validate all implemented commands/examples and requirement coverage across `README.md`, `infra/aws/permissions.md` and `specs/013-aws-deployment/quickstart.md`; record FR-001–009 / SC-001–005 coverage and unresolved AWS/device/player dependencies in `specs/013-aws-deployment/validation/coverage.md`. Preserve existing product evidence gaps rather than equating hosting acceptance with MVP acceptance. (FR-001–009)
- [ ] T033 Run `bun run typecheck`, `bun run test`, `bun run build` and `bun run audit:build -- dist` after affected tests pass; record commands/results, pinned tools and final release audit in `specs/013-aws-deployment/validation/final.md`. The full test suite must include local deployment tests and never implicitly touch AWS. Fix regressions through failing tests first; all existing automated suites must pass before any conventional commit, with missing tools explicitly unrun. (FR-001–009; PRD constitution III)
- [ ] T034 Review feature acceptance against quickstart Q1–Q6, story checkpoints and `specs/013-aws-deployment/validation/coverage.md`; record completed outcomes and exact remaining limitations in `specs/013-aws-deployment/validation/final.md`. Do not mark AWS/device checks complete without evidence or claim overall MVP acceptance without the existing PRD player gates. (SC-001–005)

## Dependencies and Execution Order

```text
T001 → T002 → T003 → T004 → T005 → T006 → T007
  → US1: (T008 | T009 | T010) → T011 → T012 → T013 → T014 → T015 → T016 → T017
  → US2: (T018 | T019) → T020 → T021 → T022
  → US3: (T023 | T024) → T025 → T026 → T027 → T028 → T029
  → T030 → T031 → T032 → T033 → T034
```

- Tests must fail for the intended observable behavior before their corresponding implementation. A missing test helper or invalid fixture is not sufficient red evidence.
- US1 depends on the foundation, not US2/US3. US2 requires the US1 publishing capability for hosted acceptance; US3 uses the same publishing capability and US2's settled delivery behavior. Shared code/tests make sequential story implementation the default.
- The graph shows the normal full-evidence route. External checks T017, T021–T022, T028–T029 require account/device access; lack of access does not block subsequent independent local implementation or regression work. Keep those checkboxes open and block final acceptance, not useful local progress. T028 and T029 require actual deployed releases; T021–T022 require a verified hosted build.
- T030–T031 may follow US1's implemented CLI if later external checks are unavailable, but must not edit shared CLI/test files concurrently with US3. T032–T034 follow all local implementation; T034 may only record pending acceptance if external evidence remains absent.
- `[P]` test groups use distinct files once their common predecessor is complete. Split infrastructure and HTTP test files refine the planned tooling test layout and remain covered by existing Vitest globs. No parallel edits to shared test/CLI files across stories.

## Parallel Examples per Story

- **US1**: After T007, T008 (`tests/tooling/deploy-infra.test.ts`), T009 (`tests/tooling/deploy.test.ts`) and T010 (`tests/e2e/deployment.spec.ts`) can prepare independent failing contract/integration cases. Complete these before T011–T015.
- **US2**: After US1 local implementation, T018 browser scenarios and T019 HTTP verification cases can run independently in their separate files. Both precede T020. Phone functional and performance checks share devices and should be scheduled sequentially.
- **US3**: After US2 local delivery behavior settles, T023 orchestration failure tests and T024 multi-client worker tests can run independently. Both precede their respective recovery/platform fixes. AWS mutation exercises remain serialized.

## Implementation Strategy

1. Finish setup and the immutable delivery foundation. Keep ordinary local builds/preview and root PWA identity working throughout.
2. Deliver US1 as the smallest useful deployment increment: one audited release at a verified custom HTTPS URL with repeatable provisioning. Do not describe infrastructure-ready or staged as a published release.
3. Deliver US2's complete mobile/offline acceptance, then US3's update/recovery capability. Preserve meaningful checkpoints and record red/green evidence for each slice.
4. Complete removal safeguards, documentation, full regressions and requirement coverage. No CI/CD, gameplay server, new player accounts, automatic pruning or unrelated optimization enters this task list.
5. Full feature acceptance requires all three stories and actual AWS/reference-phone evidence. Existing five-player gameplay evidence remains an overall-MVP prerequisite; this hosting feature neither fabricates nor waives it.

## Task Coverage Summary

| Area | Tasks | Requirement / validation coverage |
| --- | --- | --- |
| Setup and foundation | T001–T007 | Shared FR-001–008 prerequisites; config/adapter, release identity and worker behavior |
| US1 (10 tasks) | T008–T017 | FR-001–005, FR-009; Q1–Q2; first publication, IAM, ownership and verification |
| US2 (5 tasks) | T018–T022 | FR-005, FR-008; Q5; complete mobile/offline behavior and budgets |
| US3 (7 tasks) | T023–T029 | FR-004, FR-006–009; Q3–Q4 and device update checks |
| Cross-cutting | T030–T034 | FR-009/Q6 removal plus complete FR/SC coverage and full regression |

34 tasks total: 22 story tasks and 12 setup/foundation/cross-cutting tasks. Seven tasks carry `[P]`, in three independent test groups. No implementation or acceptance result is claimed by generation of this file.
