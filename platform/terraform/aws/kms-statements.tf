resource "aws_kms_key" "statement_signing" {
  description              = "Signs monthly loyalty statements sent to customers"
  key_usage                = "SIGN_VERIFY"
  customer_master_key_spec = "RSA_2048"
  deletion_window_in_days  = 30

  tags = {
    component = "loyalty-statements"
  }
}
