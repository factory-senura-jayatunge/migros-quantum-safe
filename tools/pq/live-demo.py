#!/usr/bin/env python3
"""Reproduce the storefront policy transition locally, without AWS access."""
import argparse
import contextlib
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import select
import socket
import subprocess
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
spec = importlib.util.spec_from_file_location("live_check", HERE / "live-check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)
BEFORE = "ELBSecurityPolicy-TLS13-1-2-2021-06"
AFTER = "ELBSecurityPolicy-TLS13-1-2-PQ-2025-09"
POLICY_FILE = "platform/terraform/aws/alb.tf"
SOURCE = "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/describe-ssl-policies.html"
CLASSIC = check.CLASSIC
POLICIES = {
    BEFORE: CLASSIC,
    AFTER: "X25519MLKEM768:SecP256r1MLKEM768:SecP384r1MLKEM1024:" + CLASSIC,
}
CIPHERS = ":".join([
    "ECDHE-ECDSA-AES128-GCM-SHA256", "ECDHE-RSA-AES128-GCM-SHA256",
    "ECDHE-ECDSA-AES128-SHA256", "ECDHE-RSA-AES128-SHA256",
    "ECDHE-ECDSA-AES256-GCM-SHA384", "ECDHE-RSA-AES256-GCM-SHA384",
    "ECDHE-ECDSA-AES256-SHA384", "ECDHE-RSA-AES256-SHA384",
])


def listener_policy(config):
    listener = re.search(r'resource "aws_lb_listener" "storefront_https" \{([\s\S]+?)\n\}', config)
    if not listener:
        raise ValueError("Storefront listener missing")
    return check.field(r'^\s*ssl_policy\s*=\s*"([^"]+)"', listener.group(1))


@contextlib.contextmanager
def server(openssl, directory, policy):
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    process = subprocess.Popen([
        openssl, "s_server", "-accept", f"127.0.0.1:{port}",
        "-cert", str(directory / "cert.pem"), "-key", str(directory / "key.pem"),
        "-groups", POLICIES[policy], "-serverpref",
        "-min_protocol", "TLSv1.2", "-max_protocol", "TLSv1.3",
        "-cipher", CIPHERS,
        "-ciphersuites", "TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256",
        "-www", "-no_ticket",
    ], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    try:
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            ready, _, _ = select.select([process.stdout], [], [], max(0, deadline - time.monotonic()))
            if not ready:
                break
            line = process.stdout.readline()
            if line.startswith("ACCEPT"):
                yield port
                return
            if not line and process.poll() is not None:
                raise ValueError("Local TLS server failed to start")
        raise ValueError("Local TLS server startup timed out")
    finally:
        if process.poll() is None:
            process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        process.stdout.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--openssl", default=os.environ.get("OPENSSL", "openssl"))
    parser.add_argument("--baseline-ref", default="estate-seed-v1")
    parser.add_argument("--out", type=Path, required=True, help="New evidence directory")
    args = parser.parse_args()
    baseline = subprocess.check_output(
        ["git", "-C", str(ROOT), "show", f"{args.baseline_ref}:{POLICY_FILE}"], text=True)
    current = (ROOT / POLICY_FILE).read_text()
    if listener_policy(baseline) != BEFORE or listener_policy(current) != AFTER:
        raise ValueError("Expected classical baseline and hybrid working-tree listener policy")
    args.out.mkdir(parents=True, exist_ok=False)
    records = []
    with tempfile.TemporaryDirectory(prefix="pq-live-") as tmp:
        directory = Path(tmp)
        directory.chmod(0o700)
        generated = check.run(args.openssl, [
            "req", "-config", "/dev/null", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
            "-noenc", "-sha256", "-days", "1", "-subj", "/CN=localhost",
            "-addext", "subjectAltName=DNS:localhost",
            "-keyout", str(directory / "key.pem"), "-out", str(directory / "cert.pem"),
        ])
        if generated.returncode:
            raise ValueError("Ephemeral local certificate creation failed")
        for policy, scenarios in [
            (BEFORE, [("before", "hybrid", "1.3", "X25519")]),
            (AFTER, [
                ("after", "hybrid", "1.3", "X25519MLKEM768"),
                ("classic-fallback", "classic", "1.3", "X25519"),
                ("tls12-fallback", "classic", "1.2", "X25519"),
            ]),
        ]:
            with server(args.openssl, directory, policy) as port:
                for name, profile, tls, expected in scenarios:
                    record = check.probe(port, directory / "cert.pem", args.openssl, profile, tls)
                    if record["negotiated_group"] != expected:
                        raise ValueError(f"{name}: expected {expected}")
                    record.update({
                        "scenario": name,
                        "source_policy": policy,
                        "source_config": POLICY_FILE,
                        "source_config_sha256": hashlib.sha256(
                            (baseline if policy == BEFORE else current).encode()).hexdigest(),
                        "mapping_source": SOURCE,
                    })
                    records.append(record)
                    (args.out / f"{name}.json").write_text(json.dumps(record, indent=2) + "\n")
                    print(check.readable(record), flush=True)
        if len({r["certificate"]["sha256_fingerprint"] for r in records}) != 1:
            raise ValueError("Certificate unexpectedly changed during transition")
    (args.out / "terminal.txt").write_text("\n".join(map(check.readable, records)) + "\n")
    print("PASS: before, hybrid after, classic-only and TLS 1.2 compatibility; ephemeral material removed")


if __name__ == "__main__":
    main()
