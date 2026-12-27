# AWS Deployment Validation Guide

The local CLI and deployment test commands are implemented. This guide defines live and device acceptance procedures; see `validation/final.md` for actual results and pending checks. AWS preflight succeeded for account/zone ownership but live provisioning is blocked by missing CloudFormation permissions. No AWS resources were created.

## Prerequisites and setup

Use repository-pinned Bun 1.4.2, Node 24.21.0, Godot 4.7.2 and export templates; preserve existing dependencies. Full regression additionally requires browser binaries/host libraries and Blender 5.2.2 LTS. Install AWS CLI v2 and record its exact version. Obtain the expected AWS account ID, existing public hosted-zone ID, chosen hostname and hosting region. Use the account's locally configured named IAM-key profile; never place keys in this guide, config JSON, command arguments, repository or evidence logs.

Existing local setup commands (from repository root):

```sh
bun install --frozen-lockfile
bun run setup:godot
bun run playwright install chromium webkit
aws --version
aws configure --profile sor-deploy
```

`aws configure` is an interactive local owner action, not something an agent should populate by requesting secrets in chat. Populate ignored `.deploy/config.json` from the `infra/aws/deployment.example.json` using the [configuration contract](contracts/deployment-cli.md). IAM permissions are documented in `infra/aws/permissions.md`. Certificate region is fixed to `us-east-1`; hosting region remains configurable.

## Test-first local checks

Before implementation changes, add meaningful failing cases to the existing suites, observe the expected failures, then implement and run the same cases. Focused commands:

```sh
bun run vitest run tests/tooling/deploy.test.ts tests/tooling/export.test.ts tests/tooling/release-audit.test.ts tests/platform/worker.test.ts
bun run test:e2e:deploy -- --project=chromium
bun run test:e2e:deploy -- --project=webkit
```

The deployment Playwright configuration must default to a local A/B hosting fixture, skip hosted cases unless remote mode is explicitly selected, and never mutate AWS. It emulates routing selection, headers, interrupted staging and mixed propagation, while using real workers. These tests join full `bun run test` coverage. Remote mode is explicit and read-only:

```sh
SOR_DEPLOY_URL=https://game.example.com bun run test:e2e:deploy -- --grep hosted
```

Replace the example URL before use. Remote-mode tests must reject absent/invalid URLs and not start a local server or upload content. Local fault injection belongs in the local fixture; exercise real publication only through the documented CLI. Extend tsconfig coverage for the new Playwright configuration.

## Q1 — Provision and repeat safely (FR-001–004, FR-009; SC-001, SC-004)

Commands:

```sh
bun run deploy -- check --config .deploy/config.json
bun run deploy -- review --config .deploy/config.json
bun run deploy -- apply --config .deploy/config.json --review .deploy/certificate-review.json
bun run deploy -- review --config .deploy/config.json
bun run deploy -- apply --config .deploy/config.json --review .deploy/hosting-review.json
bun run deploy -- status --config .deploy/config.json
```

Use actual receipt paths printed by review; names above illustrate the two phases. Inspect account/hostname and proposed changes before apply. Record DNS records before/after with sensitive unrelated data omitted. Expected: certificate ready, owned infrastructure ready, no claim that a release is live yet. Root returns explicit 503 before first publication. Repeat review twice: no duplicates or unrelated DNS changes.

Unit/contract failure cases: absent/invalid profile, wrong account, insufficient permissions, private/wrong zone, existing unowned hostname, stale receipt and concurrent stack update. Each rejects or reports actionable pending/failure rather than false success; assertions prove no downstream publication calls occurred. Do not modify an unrelated real hostname to simulate a conflict.

## Q2 — Publish the complete release (FR-003–005; SC-002, SC-005)

Existing commands:

```sh
bun run build
bun run audit:build -- dist
```

Commands, using the publication ID and receipt returned by preceding operations:

```sh
bun run deploy -- stage --config .deploy/config.json --dir dist
bun run deploy -- review-publish --config .deploy/config.json --publication PUBLICATION_ID
bun run deploy -- publish --config .deploy/config.json --review .deploy/publication-review.json
bun run deploy -- verify --config .deploy/config.json --publication PUBLICATION_ID
```

Expected: complete object read-back hashes, correct MIME/encoding, root no-store, immutable caching, valid HTTPS and HTTP redirect, no unexpected public files. Direct anonymous S3 requests and operator-record requests through the hostname fail. Missing assets return errors, not HTML. `verify` checks full required inventory and wrapper/worker bytes and invokes the independently runnable hosted browser smoke, which loads the engine and reaches ordinary playable entry with no missing-resource or mixed-content errors.

Record build/publication IDs, source revision, tool versions, stack/distribution status, verified URL and evidence paths. Audit public objects and packed export content for excluded source/test/diagnostic/local-secret material. Record actual transfer and decoded cache sizes separately, including engine overhead; do not substitute preview gzip sizes for hosted measurements.

## Q3 — A → B → A without disrupting clients (FR-006–008; SC-003)

1. Publish validated A. Open two controlled game windows; complete caching and begin a run in one. Keep the other in locked preparation/countdown.
2. Build distinguishable B without modifying gameplay semantics and publish it. Both old windows must retain their version, input and run state; no update reload or instructions during locked phases. A fresh clean browser context sees B after completed publication.
3. Remove one cached A asset in the local fixture and invoke existing repair: it must fetch A's immutable bytes after B is live. Run this automated case with root/SW responses deliberately drawn from different publication states; mismatched readiness remains false and online play remains available.
4. Reach Home/results and follow the established close-all-game-windows instruction. Close every controlled tab/installed window, then reopen online. B becomes active without clearing browser data.
5. Use `review-rollback --build BUILD_A` and `rollback --review RECEIPT` from the CLI contract. Verify a new publication ID and A's bytes; repeat the safe activation flow. Settings remain local and intact.
6. Repeat rollback while B is waiting behind active A, while B is active, and with no existing worker. Test two tabs and installed windows; no stale waiting B may reappear after completed rollback and the safe reopening flow.
7. Keep a cached client offline throughout publication; it remains playable offline and updates only after reconnecting and the safe activation flow.

## Q4 — Failures and recovery (FR-004, FR-006–007; SC-004)

Automate interrupted upload, missing/integrity-invalid content, wrong MIME, immutable-key collision, failed change set, stale prior selection and timeout after routing changed. Before promotion, root selection must remain A. After promotion begins, a lost connection must return pending/recovery-required until remote reconciliation establishes the state. Resume with status/verification or reviewed restoration; never report A unchanged solely from a failed laptop process. Existing assets remain available; retry reuses identical staged objects.

Real-account recovery exercise may stop the local command after submitting an update, then run status; it must reconcile without duplicating resources. Do not introduce intentionally broken live content to test upload failure: local fixtures cover destructive fault injection.

## Q5 — Reference-phone acceptance (FR-008; SC-002, SC-005)

Before declaring feature acceptance, execute on iPhone 12/Safari and Pixel 6/Chrome with build/publication identity, OS/browser versions and evidence date:

- Load the custom URL, select a duo, finish a full run/results/retry; install where supported and repeat launch. Check actual-phone safe areas, resizing/fullscreen fallbacks, simultaneous movement/action and cancellation, readable muted/no-shake/reduced-motion cues.
- During held input, switch apps, lose focus and rotate portrait/landscape. Gameplay, animation, active time and audio freeze, held inputs clear and Resume is explicit. Repeat five Home/retry/interruption cycles and inspect retained resources/stalls.
- After verified caching, close the game, disable networking and cold-launch through full play/audio/results/retry in tab and installed modes. Also test interrupted caching, loading retry and unavailable audio/storage without a false readiness claim.
- Repeat Q3 publication and rollback while phone clients are active. Observe update instructions only between runs; close all game windows before reopening. Installation identity remains the root app, with no duplicate installation requirement.
- Profile the complete hosted build through the busiest encounter: target 60 fps/minimum 30 fps, frame pacing, stalls and sustained play, retaining PRD content budgets. Record missing evidence explicitly. Existing five-player gameplay evaluation remains a separate overall-MVP gate; successful hosting cannot substitute for it.

## Q6 — Removal review (FR-009)

Run `review-remove`; verify its inventory names only feature-owned aliases/distribution/function/certificate and explicitly retains the bucket, existing zone and unrelated records. Test refusal of wrong hostname/bucket confirmations using mocks. Actual removal is an explicit owner operation after validation; it is not a routine smoke-test step. Follow CLI ordering and verify shared certificate validation records are preserved when ownership is ambiguous. Review retained-bucket costs and use the separately confirmed purge only if the owner intends permanent deletion.

## Final regression and evidence

After affected narrow tests pass, run existing full commands and the newly integrated local deployment suite before any implementation commit:

```sh
bun run typecheck
bun run test
bun run build
bun run audit:build -- dist
```

Record command/result and failing-test evidence under feature validation records during implementation. Missing Godot, Blender, browser dependencies, AWS permissions or reference devices must be reported as blocked/unrun, never passing. Planning validates document consistency only.
