# Release engineering (team-release-eng)

- `demo-image/`, `demo-artifact/`: sources of the published demo image and release bundle (synthetic content only).
- `keys/`: published verification keys of earlier release processes.
- [VERIFY.md](VERIFY.md): how customers and stores verify what we ship.
- Publishing: `.github/workflows/estate-release.yml`, triggered by pushing an `estate-sign-*` tag.
