# Deployment Data Model

All records are tooling/hosting metadata; no player database is introduced. Requirements reference feature-local FR IDs.

## DeploymentConfig

Fields: `schemaVersion: 1`, `deploymentName`, `expectedAccountId`, `profile`, `region`, `hostedZoneId`, `hostname`.

- Require a 12-digit account ID; nonempty explicit profile/region; valid stack-safe deployment name; normalized lowercase DNS hostname without scheme, path or wildcard.
- Resolve and verify a public Route 53 zone in the expected account; the hostname must be its apex or a descendant. Validate AWS region through supported service calls rather than an invented hardcoded list.
- Derive stable stack names from deploymentName; certificate region is always `us-east-1` even if hosting is elsewhere.
- Secrets/access keys are forbidden fields. Local `.deploy/config.json` is ignored; tracked example has placeholders only. Changing account/domain/region is a reviewed infrastructure migration, not an implicit publication side effect.
- Trace: FR-001–004, FR-009.

## Release

Fields: `buildId` (existing full lowercase SHA-256), `mode: release`, `inventoryDigest`, `engineIdentity`, `entrypoint`, `objects[]` with `key`, decoded `sha256`, decoded `bytes`, `contentType`, `category`, and applicable delivery metadata; `auditSummary` and `sourceRevision` in operator evidence.

- Build identity follows existing nonrecursive generation rules; inventory covers immutable required files, excluding its own bytes and worker bytes, which are audited separately.
- Every object belongs to `/releases/<buildId>/`. Paths are normalized, unique and traversal-free; inventory entries cannot reference mutable root aliases or another build.
- Only a complete audited production release can stage; no diagnostics/test mode, symlinks escaping output, unknown files or local credentials. Validate PCK/export contents using existing audit, not filenames alone.
- Immutable key collisions with different bytes fail. Re-upload of identical objects is idempotent. Compare decoded content digests, not ETags as an assumed SHA-256.
- State: `local → audited → staging → staged-verified`; failures leave prior live selection untouched. A stage retry verifies existing objects and uploads missing ones.
- Trace: FR-005–008.

## Publication

Fields: `publicationId` (new opaque path-safe identifier), `buildId`, `previousPublicationId` (nullable), `workerWrapperKey`, `workerWrapperDigest`, `createdAt`, `configDigest`, `inventoryDigest`.

- The immutable wrapper embeds publicationId and imports the exact immutable build worker. A rollback is a new publication selecting an earlier build, never reuse of the old publication ID.
- A private operator record under `operations/` stores publication history; it is not part of the public origin allowlist or game precache. No secrets in it.
- One release may have many publications. At least current and previous successful release are recoverable; retain all published releases in this feature, with no automatic expiration.
- Trace: FR-004, FR-006–007.

## DeploymentState and ReviewReceipt

DeploymentState fields: owned stack IDs, bucket/distribution/function IDs, certificate ARN, hostname, observed `buildId`/`publicationId`, last verified publication and operation state. Read stack/function state as authoritative; a local receipt is not proof of current remote state.

ReviewReceipt fields: operation type, change-set IDs/regions, account, hostname, template/config digests, expected prior publication, target publication, verified staged digests and change summary. Persist under ignored `.deploy/`; print only nonsecret information.

- Reject a receipt if inputs, account, remote selection, template or staged digest changed. A release review must only change release-selection parameters using the existing template; reject unexpected resource replacement/deletion.
- CloudFormation serializes stack operations; additionally recheck the expected prior publication immediately before executing the reviewed change set. Stale/concurrent work stops for a fresh review, never silently overwrites a newer publication.
- No selected publication is a valid provisioned state, but not a live release.

Operation transitions:

```text
unconfigured → reviewed → provisioning → infrastructure-ready
                                    ↘ pending / failed (inspect and recover)
staged-verified → promotion-reviewed → promoting → propagating → verifying → verified
                                             ↘ pending / recovery-required
recovery-required → reviewed restoration → propagating → verifying → verified-restored
```

A timeout/disconnection after promotion begins means unknown/pending, not proof of rollback. Reconcile LIVE code, stack state and served bytes. The previous complete release remains retained; restoration must be verified before reporting it restored. An unchanged existing infrastructure review returns `no-change` without creating duplicates. Trace: FR-001, FR-004, FR-006–009.

## BrowserReleaseState

Existing buildId/cache protocol remains authoritative. A browser may have active build A, waiting publication B and a displayed shell A or B during initial network races. Offline readiness requires the displayed build to match the controller and pass complete inventory verification. Repair fetches only that worker's immutable URLs.

Natural activation occurs after all old controlled windows close. Publication identifiers do not change PWA identity or player settings. New worker installation cannot delete active caches; cleanup on activation remains scoped to application-owned superseded caches. Trace: FR-006–008; PRD NFR-006–009.
