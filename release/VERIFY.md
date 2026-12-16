# Verifying Migros Digital release artifacts

Owner: team-release-eng.

## Current releases (2026 onwards): keyless Sigstore signatures

Container images and release bundles are signed in the `estate-release` workflow with Sigstore keyless signing. No long-lived signing key exists; each signature uses a short-lived certificate issued to the workflow's GitHub OIDC identity and is logged in the public Rekor transparency log.

```sh
cosign verify ghcr.io/factory-senura-jayatunge/migros-estate-demo:<tag> \
  --certificate-identity-regexp '^https://github.com/factory-senura-jayatunge/migros-quantum-safe/\.github/workflows/estate-release\.yml@refs/tags/estate-sign-' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com

cosign verify-blob migros-estate-demo-<tag>.tar.gz \
  --bundle migros-estate-demo-<tag>.tar.gz.sigstore.json \
  --certificate-identity-regexp '^https://github.com/factory-senura-jayatunge/migros-quantum-safe/\.github/workflows/estate-release\.yml@refs/tags/estate-sign-' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com

gh attestation verify oci://ghcr.io/factory-senura-jayatunge/migros-estate-demo:<tag> --owner factory-senura-jayatunge
```

## Releases 2023-2025: OpenPGP release key

Older releases were signed with the OpenPGP key in [keys/release-signing-2023.asc](keys/release-signing-2023.asc) (fingerprint `233F BD97 FB41 6853 8131 6513 BBB7 E3A9 3CDE 81C0`, valid until 2028-03-01). The store point-of-sale updater still verifies updates with an embedded copy of this key, so the key stays published until every updater in the field has moved to Sigstore verification.

```sh
gpg --import keys/release-signing-2023.asc
gpg --verify SHA256SUMS.asc SHA256SUMS
```
