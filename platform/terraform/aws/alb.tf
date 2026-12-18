# Load balancers in front of the storefront and the partner settlement gateway.

resource "aws_security_group" "storefront_alb" {
  name        = "storefront-alb"
  description = "Public HTTPS to the storefront"
  vpc_id      = var.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "storefront_https" {
  security_group_id = aws_security_group.storefront_alb.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}

resource "aws_lb" "storefront" {
  name               = "storefront-public"
  load_balancer_type = "application"
  internal           = false
  subnets            = var.public_subnet_ids
  security_groups    = [aws_security_group.storefront_alb.id]
}

resource "aws_lb_target_group" "storefront" {
  name        = "storefront-web"
  port        = 8080
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id

  health_check {
    path = "/healthz"
  }
}

resource "aws_lb_listener" "storefront_https" {
  load_balancer_arn = aws_lb.storefront.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-PQ-2025-09"
  certificate_arn   = aws_acm_certificate.storefront.arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.storefront.arn
  }
}

resource "aws_lb" "partner_gateway" {
  name               = "partner-settlement"
  load_balancer_type = "network"
  internal           = true
  subnets            = var.private_subnet_ids
}

resource "aws_lb_target_group" "partner_gateway" {
  name        = "partner-sftp-relay"
  port        = 8443
  protocol    = "TCP"
  target_type = "ip"
  vpc_id      = var.vpc_id
}

resource "aws_lb_listener" "partner_gateway_tls" {
  load_balancer_arn = aws_lb.partner_gateway.arn
  port              = 8443
  protocol          = "TLS"
  ssl_policy        = "ELBSecurityPolicy-2016-08"
  certificate_arn   = var.partner_gateway_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.partner_gateway.arn
  }
}
