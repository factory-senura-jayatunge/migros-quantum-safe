terraform {
  required_version = ">= 1.6.0"

  required_providers {
    vault = {
      source  = "hashicorp/vault"
      version = "~> 5.0"
    }
  }

  backend "s3" {
    bucket       = "migros-digital-tfstate-111122223333"
    key          = "platform/vault-pki/terraform.tfstate"
    region       = "eu-central-2"
    use_lockfile = true
  }
}

provider "vault" {
  address = "https://vault.platform.migros.example:8200"
}
