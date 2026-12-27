# AWS Deployment Research

Date: 2026-10-18. Scope: feature 013 FR-001–009. Research used repository inspection and official AWS/browser documentation; no AWS account was accessed.

## 1. Provisioning and authentication

**Decision**: Native CloudFormation JSON templates driven by a small TypeScript/Bun CLI that invokes AWS CLI v2 with argument arrays. Use the owner's named local IAM-key profile, verify the expected account through STS, and keep credentials outside project configuration. Keep all existing pinned dependencies; no CDK, Terraform, AWS SDK or hosted runner is required. Record the exact installed AWS CLI v2 version in validation evidence.

**Rationale**: The repository already uses Bun scripts and JSON; CloudFormation supplies change review, ownership, update state and recovery without another package ecosystem or local infrastructure state backend. Separate review from execution, binding execution to the reviewed change-set identity and unchanged inputs. AWS notes change-set creation is not a guarantee of successful execution. [Change sets](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html), [local credentials](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-files.html).

**Alternatives considered**: CDK introduces synthesis dependencies; Terraform adds tool/state management; direct resource-by-resource provisioning recreates ownership/recovery; CI/CD is excluded.

## 2. Hosting, regions and ownership

**Decision**: Private S3 REST origin with public access blocked, bucket-owner-enforced ownership and CloudFront OAC signing. Bucket access is restricted to the distribution. Use a hosting stack in the configured region and a certificate stack in `us-east-1`; pass its ARN explicitly to the hosting stack. Own only the selected hostname A/AAAA aliases, certificate and validation records, never the existing hosted zone. Reject existing unowned hostname records.

**Rationale**: OAC supports private S3 origins, not website endpoints. CloudFront viewer certificates require `us-east-1`; a separate certificate stack avoids a custom cross-region runtime. Same-account public Route 53 DNS validation can be managed by CloudFormation. [OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html), [certificate requirements](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html), [certificate resource](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-certificatemanager-certificate.html), [aliases](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-to-cloudfront-distribution.html).

**Alternatives considered**: Public S3 website hosting weakens origin access control; one fixed-region stack unnecessarily ties storage location to certificates; Lambda/custom resources add no needed game capability.

## 3. Existing build and required compatibility work

**Decision**: Extend `scripts/godot/export.ts`, `web/main.ts` and `web/sw.ts` only at the delivery/platform boundary. Keep Godot gameplay unchanged. Export every required shell, manifest, icon and payload under `/releases/<buildId>/`; use absolute release URLs in runtime references and inventory. The worker navigation fallback serves its own immutable shell. Preserve manifest `id`, `start_url` and `scope` as `/`, and registration `/sw.js` with scope `/`.

**Rationale**: Current export already versions payloads, but root index/manifest/icons remain in integrity inventories and shell paths are relative. Replacing root resources makes old-release repair fail. Feature 013 refines feature 009 delivery contract's allowance for revisioned root precache entries; root aliases cease to be integrity inventory entries. Root alias files remain available in local exports for existing preview/tests. The complete immutable release is the publication input; existing content-budget and integrity audits remain authoritative.

**Alternatives considered**: `s3 sync --delete` over live files breaks old clients; changing only the distribution origin path cannot pin subsequent browser requests; an iframe or dynamic bootstrap would add unnecessary application behavior.

## 4. Publication and recovery

**Decision**: Associate one viewer-request CloudFront Function with the default/root behavior. CloudFormation parameters select a build and a distinct publication ID; `AutoPublish` manages LIVE code. Rewrite only `/`, `/index.html`, `/manifest.webmanifest` and `/sw.js` to their immutable objects. Each publication stages a unique worker wrapper containing its publication ID and importing `/releases/<buildId>/worker.js`. Publishing or rolling back generates a new publication ID, even when selecting a previous build. No KeyValueStore, database or runtime AWS API calls are needed.

**Rationale**: Stage and verify all objects before changing the single routing selection. Propagation is not globally atomic: requests can see A or B. Coherence comes from absolute immutable references and worker-bound navigation, not from an atomic-POP assumption. [Publishing updates associated distributions](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/publish-function.html); completion therefore requires deployed-state and content verification. Default/root caching stays disabled even after URI rewriting; the chosen behavior does not change with the rewritten URI. Root response headers override immutable origin metadata. [CloudFormation Function](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-cloudfront-function.html), [function event structure](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/functions-event-structure.html).

A failed staging upload cannot alter the live release. An interrupted promotion may already be live: inspect stack/function state, finish verification or restore the previous selection with a new publication ID. Never report the old selection as unchanged merely because the laptop command failed. Retain every published release and publication in this initial scope; automatic pruning is deferred so long-lived old clients can repair their exact files. Explicit full removal remains available.

**Alternatives considered**: Independently replacing root HTML and worker gives two commit points; a mutable bootstrap pointer introduces a new app startup path; publishing a previous worker byte-for-byte complicates waiting-worker rollback detection. Invalidations do not fix mixed-version references.

## 5. Worker lifecycle

**Decision**: Keep natural activation after all old controlled windows close. Preserve existing between-run update instructions, with no `skipWaiting`, `clients.claim` or forced reload. Register with `updateViaCache: 'none'`. A mismatched worker/build cannot claim offline readiness but must not prevent otherwise-loaded online play. Test rollback with both an active and a waiting newer worker.

**Rationale**: `tests/e2e/godot-offline.spec.ts` already covers multiple controlled windows. Changing activation would expand scope into cross-tab gameplay coordination. Interpret the specification's safe between-run opportunity as the established explicit close-all-windows/reopen flow, not automatic activation at Home. Imported worker scripts participate in update checking; publication-specific wrapper bytes make each promotion distinguishable. [Service worker lifecycle](https://web.dev/articles/service-worker-lifecycle), [registration cache options](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register).

**Alternatives considered**: Forced activation can change control while another tab is fighting; new worker registrations per release fragment the root installed-app identity.

## 6. HTTP delivery and compression

**Decision**: Root/default behavior has zero minimum/default/maximum cache TTL and a response policy overriding `Cache-Control: no-store`. Direct immutable release/publication paths use one-year immutable caching. Serve explicit MIME types, HTTPS redirect and errors for missing objects, without SPA fallback. The pinned nonthreaded export needs no new cross-origin-isolation headers. Use CloudFront automatic compression where eligible; measure actual transferred bytes, including large uncompressed payloads, rather than assuming all files compress.

**Rationale**: Positive minimum TTL can override origin no-cache directives. CloudFront compression has size/type restrictions, while local `scripts/preview.ts` gzip behavior is broader; local gzip measurements are not production-transfer evidence. Keep content limits and separate engine accounting unchanged. [Cache policies](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cache-key-understand-cache-policy.html), [compression](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ServingCompressedFiles.html), [response headers](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/modifying-response-headers.html).

**Alternatives considered**: Precompressed variant routing adds encoding negotiation and object variants without measured need; blanket isolation or restrictive CSP changes can alter working browser behavior.

## 7. Permissions, costs and removal

**Decision**: Document separate provisioning and publication permission sets, scoped to owned resources and selected DNS names where supported. Use reviewed previous-template updates for publication, not arbitrary user templates. Explain actions requiring wildcard resources; never require administrator credentials or create IAM users/keys. Enable stack termination protection and retain the release bucket on delete/replacement. Removal first reviews owned DNS/distribution/certificate changes, then optionally purges the retained bucket with a separate explicit destructive operation.

**Rationale**: The owner needs reproducible operations and recovery without risking their existing domain. Retained releases consume storage; document storage/requests, transfer, CloudFront Function requests and existing domain/DNS charges as cost drivers, without claiming a free tier or fixed estimate. [CloudFormation IAM](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/control-access-with-iam.html), [termination protection](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-protect-stacks.html), [retention](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html).

**Alternatives considered**: Automatic destructive cleanup risks old clients and rollback assets; unrestricted shared-domain access is unnecessary.

## Resolution

All design unknowns are resolved. Account, hostname, public hosted-zone ID and hosting region are required setup inputs, not unresolved design questions. CLI availability, real AWS access, propagation and reference-device evidence are execution dependencies. No deployment or runtime acceptance is claimed.
