# Customer-managed KMS keys for the storefront platform.

resource "aws_kms_key" "receipt_signing" {
  description              = "Signs digital receipts issued to loyalty customers; receipts are verified by the mobile app and kept 10 years"
  key_usage                = "SIGN_VERIFY"
  customer_master_key_spec = "RSA_4096"
  deletion_window_in_days  = 30

  tags = {
    component = "loyalty-receipts"
  }
}

resource "aws_kms_alias" "receipt_signing" {
  name          = "alias/loyalty-receipt-signing"
  target_key_id = aws_kms_key.receipt_signing.key_id
}

resource "aws_kms_key" "partner_settlement" {
  description              = "Wraps the data keys of daily settlement files sent to banking partners over SFTP; files are retained 7 years by both sides"
  key_usage                = "ENCRYPT_DECRYPT"
  customer_master_key_spec = "RSA_3072"
  deletion_window_in_days  = 30

  tags = {
    component = "partner-settlement"
  }
}

resource "aws_kms_alias" "partner_settlement" {
  name          = "alias/partner-settlement-wrap"
  target_key_id = aws_kms_key.partner_settlement.key_id
}

locals {
  data_keys = toset(["orders-db", "loyalty-db", "s3-exports", "app-logs", "backups", "sqs-events"])
}

resource "aws_kms_key" "data" {
  for_each = local.data_keys

  description             = "Encryption at rest for ${each.key}"
  key_usage               = "ENCRYPT_DECRYPT"
  enable_key_rotation     = true
  deletion_window_in_days = 30

  tags = {
    component = each.key
  }
}

resource "aws_kms_alias" "data" {
  for_each = local.data_keys

  name          = "alias/${each.key}"
  target_key_id = aws_kms_key.data[each.key].key_id
}
