# Deployment implementation baseline

- Branch: `013-aws-deployment`; pre-existing specification edits preserved.
- Tools: Bun 1.4.2; AWS CLI 2.33.5; Blender 5.2.2 LTS; engine/exporter and package pins unchanged.
- `bun run test:platform`: 103 passed, 2 failed before delivery implementation. Preview slow-reader test cannot bind a socket in the sandbox (`EPERM`). Reference provenance test detects an existing character-definition digest mismatch at `tests/tooling/reference.test.ts:30`. Neither is reported passing.
- Focused new tests use fake AWS responses and do not load credential files.
- Target account ID, profile, hostname, zone ID and region requested as nonsecret inputs. No live resources have been provisioned. Physical iPhone 12/Pixel 6 are unavailable to this session.
- Manual device procedures were defined before implementation in `../quickstart.md` Q5.
