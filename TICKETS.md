# Tickets

Engineering work items for the Migros Digital estate that are not code changes. Synthetic demo organisation.
Format: one section per ticket. Status is `open`, `in progress`, `blocked` or `done`.

## PQ-3 Track post-quantum signature support in Sigstore
- Status: open
- Owner: team-release-eng
- Created: 2026-09-14
- Due: 2027-12-31
- Notes: Container images and release artifacts are signed keyless through Sigstore. Review the Sigstore roadmap each quarter and plan the move when post-quantum certificates are offered. Linked risk acceptance RA-001.

## PQ-4 Public storefront certificate key type
- Status: open
- Owner: team-cloud-platform
- Created: 2026-10-02
- Due: 2027-06-30
- Notes: Public certificates for the storefront are issued by ACM. Revisit when ACM offers post-quantum certificate key types. Linked risk acceptance RA-003.

## OPS-118 Annual review of AWS account access
- Status: in progress
- Owner: team-cloud-platform
- Created: 2026-11-20
- Due: 2027-01-31
- Notes: Review IAM roles assumed from CI and remove unused ones.
