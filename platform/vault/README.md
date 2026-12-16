# Internal PKI (team-security-pki)

Vault PKI for Migros Digital: one offline-style root (`pki-root`) and one issuing CA (`pki-int`).

| Role | Used by | Issued through |
|---|---|---|
| `mesh` | Service-to-service TLS in the Kubernetes clusters | cert-manager `ClusterIssuer/internal-mesh` (`platform/k8s/cert-manager/`) |
| `vpn-gateway` | Site-to-site VPN gateway certificates | Manual issuance by team-netops (gateway exports live in the corporate estate repository) |
| `internal-api` | Internal APIs behind `internal.migros.example` | Service teams, via Vault agent |

Every system above installs `Migros Digital Internal Root CA R1` as a trust anchor. Replacing the root therefore means a coordinated trust-store change across clusters, VPN gateways and internal clients.

Pull requests run `terraform validate` only. Applies are done by team-security-pki from the PKI workstation; key ceremonies are out of band.
