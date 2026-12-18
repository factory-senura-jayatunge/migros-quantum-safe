# Storefront ALB: local TLS negotiation evidence

Loopback-only stand-in for `aws_lb_listener.storefront_https`. It does not observe the deployed AWS load balancer. A local OpenSSL 3.5 server is configured with the key-exchange groups, protocols and ciphers that the AWS Application Load Balancer documentation lists for each policy. An ephemeral ECDSA P-256 certificate stands in for the ACM P-256 certificate, and its private key is deleted after the run.

| Scenario | Policy | Client | Result |
|---|---|---|---|
| before | `ELBSecurityPolicy-TLS13-1-2-2021-06` (`estate-seed-v1`) | offers X25519MLKEM768 first | TLSv1.3, X25519 (hybrid offered, not accepted) |
| after | `ELBSecurityPolicy-TLS13-1-2-PQ-2025-09` (this branch) | offers X25519MLKEM768 first | TLSv1.3, X25519MLKEM768 |
| classic-fallback | after | classic groups only | TLSv1.3, X25519 |
| tls12-fallback | after | classic groups, TLS 1.2 | TLSv1.2, X25519 (AWS: hybrid is TLS 1.3 only) |

Rerun from the repository root with OpenSSL 3.5 or later (a new output directory is required):

```sh
python3 tools/pq/live-demo.py --openssl /path/to/openssl-3.5/bin/openssl --out /tmp/live-tls-$(date +%s)
```

After a person applies the change, confirm the deployed result in the ALB connection logs (key-exchange field). This stand-in is not a substitute for that check.
