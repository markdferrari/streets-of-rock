# Implementation Plan: AWS Deployment

**Branch**: `013-aws-deployment` | **Date**: 2026-10-18 | **Spec**: [spec.md](spec.md)

**Input**: `specs/013-aws-deployment/spec.md`

## Summary

Deliver laptop-operated AWS hosting using CloudFormation, private S3, CloudFront OAC, an ACM certificate and aliases in the owner's existing Route 53 zone. A Bun CLI uses the owner's local AWS CLI profile to review changes, provision, stage audited releases, publish, verify and recover. No CI/CD, game server, player accounts or gameplay changes are introduced.

Extend the existing immutable Godot export so shell, icons, manifest and worker also reference a complete immutable release. A CloudFront Function selects the live build/publication for root requests. Stage all content before changing that selection. Retain previous releases and the existing natural service-worker activation after all game windows close; rollback selects a previous build with new worker publication bytes. See [research](research.md) for alternatives and official sources.

## Technical Context

**Language/Version**: TypeScript 6.0.3 / Bun 1.4.2 for tooling; CloudFormation JSON; CloudFront JavaScript runtime 2.0 for a small URI function. Existing Godot/GDScript 4.7.2 remains unchanged.

**Primary Dependencies**: AWS CLI v2 as an external local prerequisite (record exact tested version), existing Workbox 7.4.1. Preserve Node 24.21.0, GUT 9.7.1, Vitest 4.1.11, Playwright 1.63.0 and Blender 5.2.2 LTS pins. No new package dependencies planned.

**Storage**: Private retained S3 release/publication objects; CloudFormation-managed infrastructure and live selection; ignored local configuration/review receipts; existing browser Cache Storage/local storage. No database or new remote telemetry.

**Testing**: Existing Vitest tooling/platform suites, Playwright Chromium/WebKit and Godot/GUT/parity/Blender suites. Add deploy unit/contract tests to the existing tooling glob, a two-release local HTTP fixture and a separate explicit remote deployment smoke configuration. AWS verification and physical phone checks supplement local tests.

**Target Platform**: AWS static hosting; iPhone 12/Safari and Pixel 6/Chrome, browser and installed modes. Local deployment from a laptop with Bun and AWS CLI v2; use argument-array subprocess calls without shell-dependent interpolation.

**Project Type**: Existing mobile browser game plus local deployment CLI and declarative infrastructure.

**Performance Goals**: Preserve PRD NFR-002 / SC-006 and FR-060 / FR-068 budgets: target 60 fps, minimum 30 fps during the busiest encounter, 30 MiB game content and 16 MiB per content file, separate engine accounting. Record actual CloudFront transfer and cache sizes; no invented traffic or spend target.

**Constraints**: Stable root HTTPS app identity; no secrets in configuration, artifacts or logs; no source/test/diagnostic artifacts in production; existing hosted zone remains external. CloudFront certificate stack in `us-east-1`, hosting stack in configured region. Published immutable files are not overwritten or automatically pruned. No forced worker activation.

**Scale/Scope**: One AWS account, public hostname, deployment and region; two infrastructure stacks; single owner-operated release workflow. Resource credentials and account/domain values are setup inputs. Includes rollback and explicit removal, excludes multiple environments and CI/CD.

## Constitution Check

Pre-research review: PASS for the proposed scope. Post-design review: PASS for planning; runtime/device evidence remains outstanding. No constitution exception is required.

- [x] **Specification-led delivery**: Feature FR-001–009 map to Stories 1–3 and PRD NFR-001–009 / AC-019–021. The traceability table below covers every requirement. Feature 013 takes up PRD NFR-005's deferred hosting work. No gameplay tuning or future-vision scope is added.
- [x] **Touch combat**: No simulation/control changes. Quickstart Q5 repeats simultaneous/cancelled input, safe areas, muted/reduced-motion cues, resizing and explicit Resume on both phones; no inferred device pass.
- [x] **Test-first implementation**: Vitest failing tests precede config validation, ownership safeguards, release URL/inventory changes, staging and recovery; Playwright failing two-release scenarios precede worker/publication integration. Run the narrow slice first, then `bun run typecheck`, `bun run test`, release build/audit before committing. Manual procedures are defined in Q5 before implementation.
- [x] **Mobile-web reliability**: Immutable repair URLs, release-bound navigation and natural activation protect preparation/countdown/runs, offline use and multi-window clients. Q3–Q5 cover update/rollback, offline readiness, failures, lifecycle, audio and storage.
- [x] **Focused scope and measured quality**: AWS services address hosting directly; thin CLI reuses Bun with no new package framework. Full build/device performance and budgets remain required. Existing five-player product evidence remains outstanding where missing; deployment adds no combat changes or substitute acceptance claim.
- [x] **Delivery discipline**: Active branch is `013-aws-deployment`; preserve existing spec edits. Planning uses document validation only and makes no commit or AWS changes. Implementation records failing/passing commands and all required suites before any commit; missing tools/device/account evidence is reported explicitly.

The design refines `specs/009-godot-rewrite/contracts/delivery.md`: mutable root aliases are no longer precache inventory entries and a single routing selection replaces separate root shell/worker writes. That historical contract remains historical; feature 013's [delivery contract](contracts/delivery.md) governs the new implementation. Existing natural activation and root PWA identity are preserved. Close-all-windows/reopen is the existing safe update opportunity; this is not an automatic Home activation feature.

## Project Structure

### Documentation (this feature)

```text
specs/013-aws-deployment/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── contracts/
    ├── deployment-cli.md
    └── delivery.md
```

`tasks.md` is the next phase and is not generated by this plan.

### Source Code (repository root)

```text
infra/aws/                         # new declarative templates and nonsecret example
  certificate.template.json
  hosting.template.json
  deployment.example.json
  permissions.md
scripts/deploy/                   # new thin CLI, AWS adapter, validation/release workflow
  cli.ts
  aws.ts
  config.ts
  release.ts
scripts/godot/export.ts            # extend immutable shell/worker/inventory generation
scripts/audit-build.ts             # retain and extend production publication checks
scripts/preview.ts                # retain ordinary local preview behavior
web/main.ts                       # stable worker registration/update cache policy
web/sw.ts                         # immutable navigation fallback and repair allowlist
web/                              # existing shell/manifest/icon inputs
package.json                      # add deploy and explicit hosted smoke commands
.gitignore                        # ignore .deploy/ config/receipts; retain .env exclusions
README.md                         # local setup, lifecycle, costs and cleanup guide
playwright.deploy.config.ts       # new explicit local/remote deployment validation
tests/tooling/deploy.test.ts      # new orchestration and failure contracts
tests/tooling/export.test.ts      # extend existing export assertions
tests/tooling/release-audit.test.ts
tests/platform/worker.test.ts
tests/e2e/deployment.spec.ts       # new A/B fixture + explicitly opted-in hosted checks
```

**Structure Decision**: Extend the existing repository rather than introduce a service or separate application. Keep AWS invocations behind a small adapter for deterministic failure tests. New tests enter existing tooling coverage; ordinary full tests use local fixtures and never mutate an AWS account. The explicit remote smoke command reads the deployed site only. Build-generated publication wrappers are not authored game code.

## Design and Implementation Boundaries

1. **Infrastructure**: Certificate stack owns ACM certificate and its validation lifecycle; hosting stack owns bucket/OAC/policies/distribution/function/cache policies and selected aliases. Use public hosted-zone validation and reject unowned alias/name conflicts. Enable termination protection, bucket retention and ownership tags. Initial stack state may have no selected release: root requests return an explicit 503 until first publication; infrastructure-ready is not release-successful.
2. **Export**: Extend the existing build identity descriptor with changed delivery inputs. Keep nonrecursive identity/inventory hashing from feature 009. Version all precached content, worker navigation and loader references, retaining root aliases for local preview compatibility. Audit allowlisted production output, not arbitrary directory sync.
3. **Stage**: Verify release mode, inventory, sizes/digests and approved output, upload only missing immutable objects, reject same-key different-byte collisions, then read back and verify staged bytes/headers. Prepare publication-specific worker bytes and a record. No live selection changes during staging.
4. **Promote/recover**: Review a previous-template CloudFormation update whose only changes are build/publication selection. Bind it to the observed prior selection and verified object digests. Recheck before execution; reject stale reviews and concurrent stack operations. After stack completion, verify LIVE function identity, distribution deployment and HTTPS/browser behavior. Reconcile ambiguous failures; recovery selects the previous build with a new publication. See state model and CLI contract.
5. **Browser compatibility**: Worker mismatch during edge propagation is nonblocking for otherwise-loaded online play and cannot grant offline readiness. No forced activation or cache deletion on install. Root aliases are never immutable in browser HTTP caches. Preserve existing update instructions only at safe boundaries.
6. **Operations**: Document IAM permissions, local-key setup, costs, partial failure, retained releases, removal and missing evidence. Use bounded waits with pending results and resumable status; do not turn waiter timeout into success or silently retry destructive operations.

## Traceability and Verification

| Feature requirements | Design / acceptance verification |
| --- | --- |
| FR-001, FR-002 | Templates, CLI review/apply, external-zone ownership and HTTPS routing; Q1 first setup and idempotence |
| FR-003 | CLI credential chain/account check, scoped permission guide, output redaction and release allowlist; Q1 negative cases and Q2 audit |
| FR-004 | Review receipts, explicit operation states and reconciliation; Q1 errors and Q4 interruption |
| FR-005 | Export/inventory/audit, immutable staging and HTTP MIME/error behavior; Q2 complete release verification |
| FR-006 | Single routing selection, pinned worker/shell, retained old objects and no forced activation; Q3 multi-client update and Q4 failed staging |
| FR-007 | Publication identity distinct from build identity, retained builds, rollback verification; Q3 A→B→A including waiting B |
| FR-008 | Existing platform behavior and full real-device offline/performance checks; Q3 and Q5 |
| FR-009 | Example configuration, permissions, README and CLI removal contract; Q1 setup and Q6 resource review/removal |

## Phase Outputs and Next Gate

Phase 0 decisions are complete in [research.md](research.md). Phase 1 defines [entities and transitions](data-model.md), [CLI](contracts/deployment-cli.md), [HTTP and release delivery](contracts/delivery.md) and [validation procedures](quickstart.md). No design clarification remains. Implementation requires executable tasks, local tool setup, owner-supplied configuration and real-account/device validation; those are not claimed complete here.

## Complexity Tracking

No constitution violations. Two regional stacks satisfy the certificate constraint without a cross-region custom resource. The small edge function is necessary to select a complete release with one managed change; it contains no gameplay logic or runtime network calls.
