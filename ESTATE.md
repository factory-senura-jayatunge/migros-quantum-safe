# Migros Digital estate

This branch models the engineering estate of Migros Digital, a **synthetic demo organisation**. Teams, domains (`*.migros.example`), AWS account numbers and people are invented. Nothing here is deployed.

| Component | Directory | Team |
|---|---|---|
| Identity services (JWT, CA service, crypto-agility library, IPsec lab) | existing Java modules, `strongswan/` | team-identity-services |
| Cloud platform (AWS) | `platform/terraform/aws/` | team-cloud-platform |
| Kubernetes runtime | `platform/k8s/` | team-runtime |
| Internal PKI (Vault) | `platform/vault/` | team-security-pki |
| Release engineering | `release/`, release workflows | team-release-eng |

The corporate side of the organisation (sign-on, VPN, HSM, vendors) lives in a separate private repository.

- Ownership: [OWNERS.yaml](OWNERS.yaml), review routing: [.github/CODEOWNERS](.github/CODEOWNERS).
- Work tracking: [TICKETS.md](TICKETS.md).
- Changes reach `estate/main` only through reviewed pull requests.
