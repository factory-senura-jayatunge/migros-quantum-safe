# AWS platform (team-cloud-platform)

Terraform for the storefront's production AWS account: customer-managed KMS keys, public certificates, load balancers and the GitHub Actions deploy role.

- State: S3 backend in the production account. Plans and applies run from the platform team's pipeline, never from pull requests.
- Pull requests run `terraform fmt -check`, `init -backend=false` and `validate` only (`estate-terraform` workflow).
- Account numbers and resource IDs in this directory are placeholders of the synthetic demo estate.
