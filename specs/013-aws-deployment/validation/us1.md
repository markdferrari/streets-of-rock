# US1 — Laptop deployment

Local implementation is complete: private-origin templates, reviewed two-region provisioning, strict account/config/DNS preflight, audited immutable staging, constrained CloudFormation publication and HTTPS/content/browser verification.

Live target supplied by owner:

- Hostname: `demo.mark-ferrari.com`
- Account: `632700996244`; named local profile: `sst-production`
- Public hosted zone: `Z06327397CWW2Y5ES995`
- Hosting: `eu-west-1`; certificate: `us-east-1`
- Configuration saved only in ignored `.deploy/config.json`; no keys requested, read directly or logged.

Read-only preflight confirmed the expected STS account and public hosted-zone relationship. The next read failed with `AccessDenied`: IAM user `mark-thinkpad` lacks `cloudformation:ListStacks` in `eu-west-1`. The owner said they will return to the permissions work. No AWS resources/change sets were created and no release was uploaded or published.

T017 remains incomplete: first setup, two no-change reruns, live HTTPS verification and actual hosted transfer measurements require the permissions in `infra/aws/permissions.md`. Local fake-AWS tests and deployment-style browser checks do not substitute for those results.
