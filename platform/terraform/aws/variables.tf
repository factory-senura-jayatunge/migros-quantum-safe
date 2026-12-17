variable "region" {
  description = "Primary AWS region for the storefront platform."
  type        = string
  default     = "eu-central-2"
}

variable "account_id" {
  description = "Production AWS account."
  type        = string
  default     = "111122223333"
}

variable "public_domain" {
  description = "Customer-facing DNS zone."
  type        = string
  default     = "migros.example"
}

variable "vpc_id" {
  description = "Production VPC."
  type        = string
  default     = "vpc-0a1b2c3d4e5f60718"
}

variable "public_subnet_ids" {
  description = "Subnets for internet-facing load balancers."
  type        = list(string)
  default     = ["subnet-0a11aa11aa11aa111", "subnet-0b22bb22bb22bb222", "subnet-0c33cc33cc33cc333"]
}

variable "private_subnet_ids" {
  description = "Subnets for internal load balancers."
  type        = list(string)
  default     = ["subnet-0d44dd44dd44dd444", "subnet-0e55ee55ee55ee555", "subnet-0f66ff66ff66ff666"]
}

variable "partner_gateway_certificate_arn" {
  description = "Certificate presented to banking partners on the settlement gateway (issued by the internal PKI, imported into ACM)."
  type        = string
  default     = "arn:aws:acm:eu-central-2:111122223333:certificate/7d0c5e2a-31c4-4f6e-9b8a-2f1e0c9d4b11"
}
