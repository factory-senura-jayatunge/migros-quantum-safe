#!/usr/bin/env python3
"""One verified TLS handshake, no application request, loopback only."""
import argparse
import datetime
import json
import os
import re
import subprocess
import sys

HYBRID = "X25519MLKEM768"
CLASSIC = "X25519:prime256v1:secp384r1:secp521r1"


def run(openssl, args, data=""):
    return subprocess.run(
        [openssl, *args], input=data, text=True, capture_output=True,
        timeout=10, env={**os.environ, "LC_ALL": "C"},
    )


def field(pattern, text):
    match = re.search(pattern, text, re.MULTILINE)
    if not match:
        raise ValueError("Missing OpenSSL result field: " + pattern)
    return match.group(1).strip()


def probe(port, ca_file, openssl="openssl", profile="hybrid", tls="1.3",
          host="127.0.0.1"):
    if host != "127.0.0.1" or not 1 <= port <= 65535:
        raise ValueError("Only literal 127.0.0.1 and ports 1..65535 are allowed")
    if profile not in ("hybrid", "classic") or tls not in ("1.3", "1.2"):
        raise ValueError("Unsupported client profile or TLS version")
    groups = (HYBRID + ":" if profile == "hybrid" else "") + CLASSIC
    result = run(openssl, [
        "s_client", "-connect", f"127.0.0.1:{port}",
        "-servername", "localhost", "-verify_hostname", "localhost",
        "-CAfile", str(ca_file), "-verify_return_error", "-showcerts",
        "-no_ticket", "-no-interactive", "-groups", groups,
        "-tls1_3" if tls == "1.3" else "-tls1_2",
    ])
    # Full s_client output can contain session secrets. Never persist or print it,
    # even on errors; extract only an allowlist of public handshake fields.
    output = result.stdout + result.stderr
    if result.returncode or "Verify return code: 0 (ok)" not in output:
        raise ValueError("TLS handshake or certificate verification failed")
    pem = field(r"(-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----)", output)
    cert = run(openssl, ["x509", "-noout", "-text", "-fingerprint", "-sha256"], pem)
    if cert.returncode:
        raise ValueError("Could not inspect peer certificate")
    protocol = field(r"^Protocol: (.+)$", output)
    # OpenSSL prints "Negotiated TLS1.3 group" only for KEM groups (hybrids);
    # classic groups appear as "Peer Temp Key: X25519, ..." or "ECDH, prime256v1, ...".
    negotiated = re.search(r"^Negotiated TLS1\.3 group: (.+)$", output, re.MULTILINE)
    if negotiated:
        group = negotiated.group(1).strip()
    else:
        temp = [p.strip() for p in field(r"^(?:Peer|Server) Temp Key: (.+)$", output).split(",")]
        group = temp[1] if temp[0] == "ECDH" and len(temp) > 1 else temp[0]
    hybrid_offered = profile == "hybrid" and tls == "1.3"
    return {
        "schema_version": 1,
        "observed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "endpoint": f"127.0.0.1:{port}",
        "server_name": "localhost",
        "evidence_kind": "observation",
        "observation_scope": "local_stand_in",
        "deployed_system_observed": False,
        "openssl_version": run(openssl, ["version"]).stdout.strip(),
        "client_profile": profile,
        "configured_client_groups": groups.split(":"),
        "hybrid_offered": hybrid_offered,
        "hybrid_accepted": group == HYBRID,
        "tls_version": protocol,
        "negotiated_group": group,
        "cipher": field(r"^New, .+, Cipher is (.+)$", output),
        "certificate_verified": True,
        "certificate": {
            "signature_algorithm": field(r"^\s*Signature Algorithm: (.+)$", cert.stdout),
            "public_key_algorithm": field(r"^\s*Public Key Algorithm: (.+)$", cert.stdout),
            "key_bits": int(field(r"^\s*Public-Key: \((\d+) bit\)", cert.stdout)),
            "curve": field(r"^\s*ASN1 OID: (.+)$", cert.stdout),
            "sha256_fingerprint": field(r"^sha256 Fingerprint=(.+)$", cert.stdout),
        },
    }


def readable(record):
    cert = record["certificate"]
    return (
        f'{record.get("scenario", "probe")}: {record["endpoint"]} '
        f'{record["tls_version"]} group={record["negotiated_group"]} '
        f'hybrid_offered={str(record["hybrid_offered"]).lower()} '
        f'hybrid_accepted={str(record["hybrid_accepted"]).lower()} '
        f'cert={cert["signature_algorithm"]}/{cert["curve"]}/{cert["key_bits"]} '
        f'verified=true scope=local_stand_in'
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", choices=["127.0.0.1"], default="127.0.0.1")
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--ca-file", required=True, help="Trusted public PEM certificate")
    parser.add_argument("--openssl", default=os.environ.get("OPENSSL", "openssl"))
    parser.add_argument("--profile", choices=["hybrid", "classic"], default="hybrid")
    parser.add_argument("--tls", choices=["1.3", "1.2"], default="1.3")
    args = parser.parse_args()
    try:
        record = probe(args.port, args.ca_file, args.openssl, args.profile, args.tls, args.host)
        print(json.dumps(record, indent=2))
        print(readable(record), file=sys.stderr)
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        print(json.dumps({"status": "error", "error": str(error)}))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
