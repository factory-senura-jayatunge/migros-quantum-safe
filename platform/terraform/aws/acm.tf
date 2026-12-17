# Public certificates for customer-facing endpoints.

resource "aws_acm_certificate" "storefront" {
  domain_name               = "shop.${var.public_domain}"
  subject_alternative_names = ["www.${var.public_domain}", "api.${var.public_domain}"]
  validation_method         = "DNS"
  key_algorithm             = "EC_prime256v1"

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    component = "storefront"
  }
}
