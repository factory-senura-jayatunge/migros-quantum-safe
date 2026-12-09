# Results: IPsec Tunnel

**Hybrid key exchange, post-quantum-only authentication**

Both gateways use strongSwan 6.2.0 with the native `ml` plugin. IKEv2 and
ESP rekey proposals are `aes256-sha256-x25519-ke1_mlkem768`: X25519 plus
FIPS 203 ML-KEM-768 as an additional key exchange under RFC 9370.
The first CHILD_SA derives its keys from the hybrid IKE SA; subsequent
CHILD_SA rekeys perform the configured exchanges.

OpenSSL 3.5.10 LTS generates FIPS 204 certificates using its default provider:
an ML-DSA-87 CA and ML-DSA-65 gateway keys. liboqs and oqs-provider are no
longer required. strongSwan 6.0.x supports ML-KEM but not ML-DSA
authentication; 6.2.0 adds ML-DSA support to `ml` and other crypto plugins.

## Transition

Upgrade both gateways and regenerate their certificates together with
`openssl-gen` during a coordinated restart. There are no external peers or
stored application messages to migrate in this prototype. X25519 stays in
the proposal; there is still no classical-only proposal. Old `kyber3` peers
cannot negotiate this configuration, and old Dilithium5 certificates cannot
authenticate to the native ML-DSA implementation.

Certificates are post-quantum only, not hybrid. This change does not add
RSA/ECDSA authentication or a classical-only fallback. Roll back both
gateways and the generator together, then regenerate the old certificates
at the next start. Do not mix the two certificate generations.

## Verification

After building and starting the Compose stack:

```sh
docker exec swan-carol swanctl --list-sas
docker exec swan-carol swanctl --list-certs
docker exec swan-moon swanctl --list-certs
```

Expect `CURVE_25519` and `KE1_ML_KEM_768` on the IKE SA, and ML-DSA-65
gateway keys / ML-DSA-87 CA keys. Exercise a CHILD_SA rekey as well as the
initial connection, then visit the interaction page and check the
jwt-client healthcheck over the tunnel. A peer offering only `kyber3`
must fail.

ML-KEM-768 exchanges add a 1,184-byte public key and 1,088-byte ciphertext.
ML-DSA-65 gateway public keys are 1,952 bytes and their ML-DSA-87 CA
signatures are 4,627 bytes. IKE fragmentation remains enabled with the
existing 1,480-byte fragment size and 30,000-byte maximum packet setting.
Check the full tunnel and its fragmented IKE_AUTH exchange in the target
container environment before deployment.
