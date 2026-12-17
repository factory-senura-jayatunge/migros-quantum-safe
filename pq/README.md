# Post-quantum policy (team-security-pki)

New code and configuration must not add RSA, ECDSA, ECDH/X25519, EdDSA, finite-field Diffie-Hellman or DSA unless a post-quantum or hybrid option is unavailable **and** the risk is accepted here.

- `risk-log.yaml`: accepted risks. Every entry names an owner team, a ticket in TICKETS.md, who accepted it, the paths and algorithm families it covers, and an expiry date. Expired entries stop covering new uses and are flagged on every pull request.
- `baseline.json`: SHA-256 hashes of the uses that existed when the guardrail was introduced, so moving or re-indenting an existing line does not fail a pull request. It holds no file names or algorithm names.
- The `pq-guardrail` check runs `tools/pq/guardrail.cjs` on every pull request to `estate/**`. It uses the migrate-post-quantum scanner at the commit pinned in `tools/pq/skill-pin.json` plus `tools/pq/rules.json`. A hit is a candidate for review, not a confirmed finding.
- Changes to this directory and to `tools/pq/` need team-security-pki review (CODEOWNERS).

Refresh the baseline only when the security team agrees: `node tools/pq/guardrail.cjs --write-baseline`.
