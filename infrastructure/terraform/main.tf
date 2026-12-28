terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "aws" {
  region = "ap-south-1"
}

data "aws_caller_identity" "current" {}

locals {
  project = "document-intelligence"

  common_tags = {
    Project     = "DocumentIntelligence"
    Environment = "Development"
    ManagedBy   = "Terraform"
  }
}

resource "random_id" "bucket_suffix" {
  byte_length = 4
}

# Private document storage
resource "aws_s3_bucket" "documents" {
  bucket        = "${local.project}-${data.aws_caller_identity.current.account_id}-${random_id.bucket_suffix.hex}"
  force_destroy = false
  tags          = local.common_tags
}

resource "aws_s3_bucket_public_access_block" "documents" {
  bucket                  = aws_s3_bucket.documents.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "documents" {
  bucket = aws_s3_bucket.documents.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "documents" {
  bucket = aws_s3_bucket.documents.id

  rule {
    id     = "expire-old-documents"
    status = "Enabled"

    filter {}

    expiration {
      days = 30
    }
  }
}

# Document metadata and processing status
resource "aws_dynamodb_table" "documents" {
  name         = "DocumentIntelligenceDocuments"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "user_id"
  range_key    = "document_id"

  attribute {
    name = "user_id"
    type = "S"
  }

  attribute {
    name = "document_id"
    type = "S"
  }

  server_side_encryption {
    enabled = true
  }

  tags = local.common_tags
}

# Dead-letter queue
resource "aws_sqs_queue" "dlq" {
  name                      = "document-intelligence-dlq"
  message_retention_seconds = 1209600
  tags                      = local.common_tags
}

# Processing queue
resource "aws_sqs_queue" "processing" {
  name                       = "document-intelligence-processing"
  visibility_timeout_seconds = 60
  message_retention_seconds  = 345600

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dlq.arn
    maxReceiveCount     = 3
  })

  tags = local.common_tags
}

# Processing notifications
resource "aws_sns_topic" "notifications" {
  name = "document-intelligence-notifications"
  tags = local.common_tags
}

output "documents_bucket_name" {
  value = aws_s3_bucket.documents.bucket
}

output "documents_table_name" {
  value = aws_dynamodb_table.documents.name
}

output "processing_queue_url" {
  value = aws_sqs_queue.processing.url
}

output "dead_letter_queue_url" {
  value = aws_sqs_queue.dlq.url
}

output "notifications_topic_arn" {
  value = aws_sns_topic.notifications.arn
}

# Lambda execution role
resource "aws_iam_role" "lambda_execution" {
  name = "document-intelligence-lambda-execution"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })

  tags = local.common_tags
}

# Basic CloudWatch logging permissions for Lambda
resource "aws_iam_role_policy" "lambda_logging" {
  name = "document-intelligence-lambda-logging"
  role = aws_iam_role.lambda_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ]
      Resource = "arn:aws:logs:ap-south-1:220147487202:*"
    }]
  })
}

output "lambda_execution_role_arn" {
  value = aws_iam_role.lambda_execution.arn
}

# Allow the deployed frontend to upload documents directly to S3
resource "aws_s3_bucket_cors_configuration" "documents" {
  bucket = aws_s3_bucket.documents.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["PUT", "GET", "HEAD"]
    allowed_origins = [
      "http://43.205.129.235",
      "http://nextdevopsprohub.cloud",
      "http://www.nextdevopsprohub.cloud",
      "https://nextdevopsprohub.cloud",
      "https://www.nextdevopsprohub.cloud"
    ]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}
