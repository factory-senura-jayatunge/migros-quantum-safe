# Commit and tag signing

Owner: team-release-eng.

- Commits and tags merged to `estate/main` are signed with SSH keys.
- Allowed signers are listed in [`.gitsigners`](../.gitsigners), one line per person or bot, in the `ssh-keygen -Y` allowed-signers format.
- Verify locally:

```sh
git config gpg.ssh.allowedSignersFile .gitsigners
git verify-tag estate-seed-v1
git log --show-signature -1
```

- Release tags (`estate-seed-*`, `estate-sign-*`) are signed by the release bot key.
- Adding or removing a signer requires a pull request reviewed by team-release-eng.
