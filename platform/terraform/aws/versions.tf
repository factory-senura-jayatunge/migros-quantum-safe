terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket       = "migros-digital-tfstate-111122223333"
    key          = "platform/aws/terraform.tfstate"
    region       = "eu-central-2"
    use_lockfile = true
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.account_id]

  default_tags {
    tags = {
      owner      = "team-cloud-platform"
      managed_by = "terraform"
      estate     = "migros-digital"
    }
  }
}
