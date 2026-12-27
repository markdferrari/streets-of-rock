# Local Deployment CLI Contract

This is the planned interface, not an implemented command. Add `bun run deploy -- <command>` backed by `scripts/deploy/cli.ts`. No command loads keys from project files or prints credential values. AWS invocations use argument arrays, the configured named profile and explicit regions; reject conflicting ambient credential overrides rather than silently target a different identity. Never use AWS CLI debug output in normal logs.

## Configuration and review

All commands accept `--config .deploy/config.json` and optional `--json`. See [data model](../data-model.md) for fields. `expectedAccountId` is mandatory. STS account verification precedes every mutation; domain ownership/public-zone checks precede provisioning. Keep `.deploy/` ignored and outside exports. Example configuration is `infra/aws/deployment.example.json`.

| Command | Contract |
| --- | --- |
| `check` | Read-only local tool/config/account/zone/ownership preflight. Report required missing permissions when discovered; do not claim that all permissions are guaranteed before execution. |
| `review` | Create and describe certificate or hosting change sets as appropriate; write review receipt and display additions/replacements/deletions. Does not execute resource changes. Certificate must be ready before hosting review can use its ARN. |
| `apply --review <receipt>` | Revalidate and execute the exact reviewed infrastructure change set. Wait boundedly; return infrastructure-ready only after verification. Repeat review/apply for hosting after certificate issuance. |
| `stage --dir dist` | Audit production output, upload immutable allowlisted files, verify hashes/metadata and prepare a new publication wrapper/record. Return publication ID; no live routing change. |
| `review-publish --publication <id>` | Verify staged publication and current selection, create a previous-template change set changing only build/publication parameters, and return bound receipt. |
| `publish --review <receipt>` | Revalidate, execute the release change set, reconcile stack/function state, wait for deployment and verify hosted release including hosted browser smoke. Do not report success from an upload/stack event alone. |
| `status` | Read remote state and reconcile any local interrupted operation. Report live selection, last verified release and pending/recovery work, not assumed local state. |
| `verify --publication <id>` | Verify expected LIVE function, deployment state, HTTPS aliases, worker bytes, complete object/inventory hashes and MIME/error/cache behavior. Invoke the hosted browser smoke after transport verification; the same read-only smoke command is also available independently. |
| `review-rollback --build <id>` | Verify a retained prior release, stage a new publication wrapper/record and review selection change. Output receipt; no automatic live mutation. |
| `rollback --review <receipt>` | Execute reviewed restoration, then perform the same waits and verification as publication. |
| `review-remove` | List owned resources, shared-domain records that remain, retained bucket and continuing charges. Produce a removal receipt; no deletion. |
| `remove --review <receipt> --confirm-hostname <hostname>` | Revalidate ownership/receipt, explicitly disable termination protection for owned stacks, remove hosting before certificate. Preserve hosted zone and retained bucket. |
| `purge-retained --review <receipt> --confirm-bucket <name>` | Separate destructive operation after removal review identifying the retained bucket. Delete only verified feature-owned contents/bucket; stale ownership or bucket mismatch stops. |

A no-change infrastructure review exits successfully without an executable change set. Publication staging of identical build bytes reuses immutable objects but creates a new publication when needed; repeating an already-executed receipt reconciles that operation rather than minting another one. Pending waits are resumed through status/verification, with a fresh review if remote state changed.

## Results and failure handling

Structured output fields: `operation`, `status`, `accountId`, `region`, `hostname`, applicable `buildId`, `publicationId`, `previousPublicationId`, `reviewFile`, `url`, `nextAction` and sanitized `errorCode`. Status values: `reviewed`, `staged`, `infrastructure-ready`, `no-change`, `pending`, `verified`, `verified-restored`, `removed`, `failed`, `recovery-required`.

Exit codes: 0 for the command's completed state (reviewed/staged is not a live release), 2 for invalid/stale input or prerequisite rejection, 3 for pending/unknown remote completion, 4 for failed/recovery-required operation. Error messages identify corrective steps without echoing credentials or full process environments.

Before promotion, failure leaves live selection unchanged. After promotion starts, inspect the actual remote state. If verification fails, offer/review restoration using the retained previous release; do not silently assume CloudFormation rolled back a successfully executed function change. Never automatically delete failed staging data or active releases.

## IAM boundaries

Provisioning permissions cover CloudFormation operations plus owned S3, CloudFront (including function/cache/response policies), ACM and tightly scoped Route 53 changes; scope DNS writes to intended alias/validation names where supported. Publication needs stack/change-set reads and updates, function publication/read, deployment reads and owned release/publication/operations object access. Use previous templates and reject unrelated change sets. Explain any AWS-required wildcard create/list actions in `infra/aws/permissions.md`; the CLI's validation is not a substitute for IAM isolation. No IAM users, access keys or privileged service roles are provisioned by this feature.

## Cost/removal documentation

Document storage growth from retained releases, object requests, content delivery/transfer and edge-function requests; link current official pricing rather than pin a cost estimate. Explain the pre-existing domain/zone charges and retained-bucket charges after stack removal. Detect shared certificate validation records and leave ambiguous/shared records intact with a manual follow-up, never delete by name alone.
