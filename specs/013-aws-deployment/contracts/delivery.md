# Hosted Release and HTTP Contract

Refines feature 009's delivery contract for feature 013 FR-005–008. Preserve its integrity protocol, build identity and content budgets.

## Routing and origin

Private S3 REST origin with OAC signing and a distribution-scoped read policy permitting only `releases/*` and `publications/*`. Operator `operations/*` records are not publicly readable. No S3 website endpoint or public ACL. HTTPS is canonical; HTTP redirects. Origin objects are never modified by browser code.

| Request path | Selected behavior / response |
| --- | --- |
| `/`, `/index.html` | Default zero-TTL behavior; function rewrites to `/releases/<selectedBuild>/index.html` |
| `/sw.js` | Default zero-TTL behavior; function rewrites to `/publications/<selectedPublication>/sw.js` |
| `/manifest.webmanifest` | Default zero-TTL behavior; function rewrites to `/releases/<selectedBuild>/manifest.webmanifest` |
| `/releases/<buildId>/*` | Immutable behavior; no release-selection rewrite |
| `/publications/<publicationId>/sw.js` | Immutable behavior; no release-selection rewrite |
| Other / missing / private paths | Error, never a homepage fallback; missing S3 objects may return 403 or 404 |

Associate the function only with the default behavior; preserve query strings where they are part of browser navigation, but do not vary release selection by user input. Validate build/publication IDs before template generation. No arbitrary path forwarding, origin selection or network calls in the function. Before first publication, root aliases return 503 with an explicit not-yet-published response.

Default cache min/default/max TTL are all zero. Its response policy overrides origin Cache-Control with `no-store`; direct immutable objects use `public, max-age=31536000, immutable`. Set error caching minimum TTL to zero where configurable, recognizing S3-origin error caching may retain a short service-enforced interval; verify newly staged paths before promotion. No root invalidation is required under this design's disabled caching; migration from a differently cached deployment would require separate handling.

## Complete release and worker

- All runtime assets, manifest icons, shell dependencies and integrity entries use absolute same-origin `/releases/<buildId>/...` URLs. No required inventory entry uses `/index.html`, root manifest or root icons. The inventory entrypoint and Workbox navigation fallback name the immutable release shell.
- Manifest `id`, `start_url`, `scope` remain `/`. Worker registration remains classic `/sw.js`, scope `/`, with `updateViaCache: 'none'`; the root route is rewritten internally, not redirected to a narrower worker URL.
- Each publication wrapper has unique bytes including publicationId and an absolute import of `/releases/<buildId>/worker.js`. Imported worker bytes and build inventory are immutable. Publication wrappers are audited separately from gameplay inventory and excluded from circular build hashing.
- Worker status/repair retains feature 009's expectedBuildId, complete digest/length verification and actionable failures. The active worker serves its own shell for navigation. Mixed-edge shell/controller IDs cannot report offline-ready; otherwise-loaded online play remains available.
- Preserve natural waiting activation after all controlled tabs/installed windows close. No skipWaiting, clients.claim, forced reload or deletion of active caches during installation. Surface existing close-all-windows instructions only between runs, never during locked preparation/countdown, gameplay or pause.
- Stage release assets, worker and wrapper first; verify exact bytes before changing selection. Retain all published releases/publications for existing clients; automatic garbage collection is out of scope.

## MIME and encoded delivery

Serve HTML as `text/html`, JavaScript/worker as `text/javascript`, WASM as `application/wasm`, PCK as `application/octet-stream`, inventory as `application/json`, manifest as `application/manifest+json`, and PNG/SVG with their correct image types. Preserve correct audio types for any shipped standalone audio. Add no untested cross-origin isolation or CSP restriction; current nonthreaded export does not require isolation.

CloudFront compression may encode eligible responses. Validate the decoded bytes against inventory SHA-256 and decoded lengths; record transfer lengths separately. Do not compare compressed Content-Length or S3 ETags directly with decoded inventory hashes. Verify `Content-Encoding` correctness, worker MIME, root no-store and immutable cache headers on the deployed hostname. Large files that are not automatically compressed must be included honestly in transfer evidence.

## Promotion completion and recovery

Successful publication requires completed CloudFormation operation, intended LIVE function code, distribution deployment completion and verified expected root/worker/content responses, followed by explicit browser smoke evidence. CloudFront propagation can return A or B temporarily; neither release may reference mutable files. See [AWS publish semantics](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/publish-function.html).

Timeout means pending. Failure after routing changed means reconcile and, if needed, restore using a new publication pointing at retained previous build. Re-run exact release verification; no old-release success claim without evidence. Rollback must be tested when B is active, waiting and absent, including two tabs and installed mode. Offline clients remain on their verified cached build until reconnecting and reaching the existing safe activation boundary.
