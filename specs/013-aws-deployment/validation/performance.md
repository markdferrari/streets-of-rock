# Performance and content evidence

T022 is incomplete: no reference phones and no live AWS-hosted transfer measurements are available. Frame pacing, stalls, sustained play and busiest-encounter 60 fps target / 30 fps minimum remain unverified on the reference devices.

Latest audited production build: `11bdb6562c9abd31ad79aedc50e088a725c43ebed96c0d5aa380b4b8ea66eba7`.

- Content including compatibility aliases/worker: 6,671,685 bytes (6.36 MiB), below 30 MiB.
- Verified pinned engine: 39,804,840 bytes, accounted separately.
- Complete exported bytes: 46,476,525.
- Local gzip estimate: 16,687,223 bytes; local Brotli estimate: 14,729,165 bytes. These are estimates, not actual CloudFront transfer sizes.
- Per-content-file 16 MiB limit and engine fingerprints pass the release audit.

All published releases are retained by design; automatic pruning and optimization without measured bottlenecks are outside scope. Existing PRD player evidence remains separate and is not waived.
