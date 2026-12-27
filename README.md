# Streets of Rock

A landscape mobile browser game with four fighters and one four-room level.
The [Godot rewrite](specs/009-godot-rewrite/spec.md) is implemented and the JS runtime
is retired. Manual phone/player acceptance is explicitly waived by the owner and
remains unverified.
See [current acceptance](specs/009-godot-rewrite/validation/acceptance.md).

Use Bun 1.4.2, Node 24.21.0 and standard Godot 4.7.2. On a feature branch, run
`bun install --frozen-lockfile`, `bun run setup:godot`, then `bun run dev` to open
the root Godot project. Templates are verified and installed project-locally.

For browser development run `bun run build:test`, then
`bun run preview -- --dir dist-test --host 127.0.0.1 --port 4173`.
Open `http://127.0.0.1:4173/` to play the normal game. The approved KayKit-driven
Grunt and bartender rigs now appear during encounters: Grunts in the first wave,
and bartenders from the second wave. `/?fixture=enemy-art` opens the separate
motion review. Enforcer/Liam artwork and furnished rooms are still in progress;
see [feature 010 gameplay integration](specs/010-upgrade-game-artwork/reviews/gameplay-enemies.md).

For a production artifact run `bun run build` and `bun run audit:build`.
To play that build on another device on your local network, run
`bun run preview -- --dir dist --host 0.0.0.0 --port 4173`, then open
`http://<your-computer-IP>:4173/` on the other device. `hostname -I` lists the
computer's network addresses.
`bun run build:diagnostics` creates the isolated read-only diagnostics artifact.

Run `bun run typecheck` and `bun run test` for the full current checks: Godot units, browser/tooling, parity, both browser projects and Blender.
Install browser binaries with `bun run playwright install chromium webkit` and the
required host libraries. Blender 5.2.2 LTS is needed for asset tests.
[Quickstart](specs/009-godot-rewrite/quickstart.md) contains focused commands,
local library overrides, review procedures and current limitations.

The [cutover record](specs/009-godot-rewrite/validation/cutover.md) maps retired tests
to replacements and identifies the preserved legacy production rollback archive.
Immutable reference fixtures and cross-release upgrade tests remain active.

Serve the production artifact over static HTTPS with correct MIME types and an
error for missing immutable assets. Keep root HTML/worker revalidated and release
URLs immutable. [Release instructions](specs/009-godot-rewrite/validation/release.md)
cover installation identity, publication order and rollback. Local LAN HTTP can
support online review, but offline/service-worker facilities require HTTPS or localhost.
AWS hosting can be provisioned from your laptop using the workflow below.

The 3D venue and all four enemy designs are documented in the
[artwork quickstart](specs/010-upgrade-game-artwork/quickstart.md).
Run `bun run validate:art` for full source/import validation and `bun run test:art`
for focused checks. `bun scripts/art/credits.ts` regenerates bundled artwork
notices; exports regenerate them automatically. Artwork Credits are available
from Home and paused Settings, including offline. Editable sources and supplier
archives stay outside production exports. Physical-phone and five-player
acceptance remain tracked separately from implementation and owner visual approval.


## Deploy to AWS from your laptop

The deployment uses private S3 behind CloudFront with a custom HTTPS hostname in your existing public Route 53 zone. CloudFormation owns two stacks: an ACM certificate in `us-east-1` and hosting in your chosen region. The existing hosted zone stays outside the stacks. No CI/CD service or gameplay server is required.

Install AWS CLI v2, configure a named local IAM-key profile, then copy the nonsecret example:

```sh
aws configure --profile sor-deploy
mkdir -p .deploy
cp infra/aws/deployment.example.json .deploy/config.json
```

Edit `.deploy/config.json` with your account ID, profile, region, public hosted-zone ID and desired hostname. Keep IAM keys in the AWS profile, outside the repository. Remove ambient access-key/session-token and AWS endpoint overrides before using the tool. See [required permissions and costs](infra/aws/permissions.md); an administrator policy is not a prerequisite.

Review and apply the certificate first, then repeat for hosting. Use the actual receipt path printed by each review:

```sh
bun run deploy -- check --config .deploy/config.json
bun run deploy -- review --config .deploy/config.json
bun run deploy -- apply --config .deploy/config.json --review .deploy/RECEIPT.json
bun run deploy -- review --config .deploy/config.json
bun run deploy -- apply --config .deploy/config.json --review .deploy/HOSTING-RECEIPT.json
```

Inspect account, hostname and resource changes before applying. Certificate issuance and distribution propagation may take longer than the tool's bounded wait; `pending` means inspect `status` and resume, not success. Hosting readiness alone is not a published game: before the first release root requests return 503.

Build, audit, stage and review publication:

```sh
bun run build
bun run audit:build -- dist
bun run deploy -- stage --config .deploy/config.json --dir dist
bun run deploy -- review-publish --config .deploy/config.json --publication PUBLICATION_ID
bun run deploy -- publish --config .deploy/config.json --review .deploy/PUBLICATION-RECEIPT.json
```

Replace the publication ID and receipt path with returned values. Stage uploads only audited immutable release paths and verifies bytes/metadata; it does not change live routing. Publish changes the single CloudFront routing selection through a reviewed CloudFormation change set. Verification checks live function/distribution state, HTTPS/asset integrity and browser startup. Browser verification requires installed Chromium/WebKit and their host libraries. It does not represent physical-phone acceptance.

Subsequent releases use the same build/stage/review/publish workflow. Old versions remain available for active clients and cache repair. Players see existing update guidance between runs: close **all** controlled game tabs and installed windows, then reopen. No update forces an active run or locked countdown to reload. Offline clients keep their verified cached build until reconnecting and following the same activation flow.

Inspect or resume verification and restore a retained build:

```sh
bun run deploy -- status --config .deploy/config.json
bun run deploy -- verify --config .deploy/config.json --publication PUBLICATION_ID
bun run deploy -- review-rollback --config .deploy/config.json --build PREVIOUS_BUILD_ID
bun run deploy -- rollback --config .deploy/config.json --review .deploy/ROLLBACK-RECEIPT.json
```

Rollback creates a fresh publication selecting the retained build, including new worker wrapper bytes. It follows the same verification/activation boundary. Interrupted staging leaves routing unchanged; interruption after promotion starts may already have changed routing. Inspect actual state and verify or review restoration instead of assuming the old version stayed selected. Stale reviews must be regenerated. Exit code 3 means pending; exit code 4 means failed/recovery required; neither is successful publication.

To run local deployment integration tests after `bun run build`, use `bun run test:e2e:deploy`. They use local fixtures and never access AWS. A separate read-only hosted smoke is available:

```sh
SOR_DEPLOY_URL=https://game.example.com bun run test:e2e:deploy -- --grep hosted
```

Use your real root HTTPS origin. The [validation guide](specs/013-aws-deployment/quickstart.md) covers full offline, multi-client update, phone and performance checks.

Review removal with `bun run deploy -- review-remove --config .deploy/config.json`. Explicit `remove --review RECEIPT --confirm-hostname HOSTNAME` removes hosting before certificate and may require rerunning after each pending deletion. The existing hosted zone and unrelated records stay intact; inspect shared certificate-validation records manually. Release storage is retained and continues incurring charges. A separate `purge-retained --review RECEIPT --confirm-bucket BUCKET` permanently deletes the verified retained bucket after both stacks are gone; it is never part of routine validation. All commands accept the same `--config` option.

Retained releases consume S3 storage and requests; delivery and routing incur CloudFront requests/transfer/function usage, alongside existing DNS/domain costs. No fixed-cost/free-tier promise is made. See the permissions guide's official pricing links. Automatic pruning and multi-environment deployment are outside this feature.
