# US3 — Updates and recovery

Local orchestration tests cover stale reviews, changed remote parameters, failed staging, immutable collisions, metadata drift, unique rollback worker bytes and safe removal boundaries. Browser tests use real generated Workbox workers: active A remains in two windows while B waits, A can repair its immutable asset after B is selected, and rollback replaces waiting B. Active B can also transition back to A after all controlled windows close, retaining local settings and cold offline launch. Mixed shell/controller versions cannot claim matching offline readiness.

Live Q3–Q4 remain unrun: AWS preflight is blocked by the documented CloudFormation permission denial. No actual production publication, interruption or restoration is claimed. T028 remains incomplete. Physical tab/installed phone rollback observations also remain incomplete under T029.
