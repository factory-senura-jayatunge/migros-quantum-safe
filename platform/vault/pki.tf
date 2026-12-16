# Internal PKI. The root signs one issuing CA; every internal certificate chains to it.
# Consumers of this hierarchy are listed in README.md.

resource "vault_mount" "root" {
  path                      = "pki-root"
  type                      = "pki"
  description               = "Migros Digital internal root CA"
  max_lease_ttl_seconds     = 315360000
  default_lease_ttl_seconds = 2592000
}

resource "vault_pki_secret_backend_root_cert" "root_r1" {
  backend      = vault_mount.root.path
  type         = "internal"
  common_name  = "Migros Digital Internal Root CA R1"
  organization = "Migros Digital"
  country      = "CH"
  ttl          = "87600h"
  key_type     = "rsa"
  key_bits     = 4096
}

resource "vault_mount" "issuing" {
  path                      = "pki-int"
  type                      = "pki"
  description               = "Migros Digital issuing CA"
  max_lease_ttl_seconds     = 94608000
  default_lease_ttl_seconds = 86400
}

resource "vault_pki_secret_backend_intermediate_cert_request" "issuing_i1" {
  backend      = vault_mount.issuing.path
  type         = "internal"
  common_name  = "Migros Digital Issuing CA I1"
  organization = "Migros Digital"
  key_type     = "ec"
  key_bits     = 384
}

resource "vault_pki_secret_backend_root_sign_intermediate" "issuing_i1" {
  backend     = vault_mount.root.path
  csr         = vault_pki_secret_backend_intermediate_cert_request.issuing_i1.csr
  common_name = "Migros Digital Issuing CA I1"
  ttl         = "26280h"
}

resource "vault_pki_secret_backend_intermediate_set_signed" "issuing_i1" {
  backend     = vault_mount.issuing.path
  certificate = vault_pki_secret_backend_root_sign_intermediate.issuing_i1.certificate
}

resource "vault_pki_secret_backend_role" "mesh" {
  backend          = vault_mount.issuing.path
  name             = "mesh"
  allowed_domains  = ["svc.cluster.local", "mesh.migros.example"]
  allow_subdomains = true
  key_type         = "ec"
  key_bits         = 256
  max_ttl          = "86400"
}

resource "vault_pki_secret_backend_role" "vpn_gateway" {
  backend          = vault_mount.issuing.path
  name             = "vpn-gateway"
  allowed_domains  = ["vpn.migros.example"]
  allow_subdomains = true
  key_type         = "rsa"
  key_bits         = 2048
  max_ttl          = "31536000"
}

resource "vault_pki_secret_backend_role" "internal_api" {
  backend          = vault_mount.issuing.path
  name             = "internal-api"
  allowed_domains  = ["internal.migros.example"]
  allow_subdomains = true
  key_type         = "ec"
  key_bits         = 256
  max_ttl          = "2592000"
}
