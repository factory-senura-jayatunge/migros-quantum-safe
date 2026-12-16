# Kubernetes certificates (team-runtime)

cert-manager configuration for the production clusters.

- `clusterissuers.yaml`: `internal-mesh` (Vault issuing CA, see `platform/vault/`) and `public-acme` (Let's Encrypt, DNS-01 through Route 53).
- `certificate-mesh.yaml`: workload certificates for service-to-service TLS, rotated daily.
- `certificate-partner-portal.yaml`: public certificate for the partner portal ingress.

Pull requests validate these manifests against the Kubernetes and cert-manager schemas (`estate-k8s` workflow).
