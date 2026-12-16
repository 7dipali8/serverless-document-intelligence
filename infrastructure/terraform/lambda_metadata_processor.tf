# Metadata and notification processor Lambda function
resource "aws_lambda_function" "metadata_processor" {
  function_name = "document-intelligence-metadata-processor"

  filename = "${path.module}/../../build/metadata-processor.zip"

  source_code_hash = filebase64sha256(
    "${path.module}/../../build/metadata-processor.zip"
  )

  role        = aws_iam_role.lambda_execution.arn
  handler     = "lambda_function.lambda_handler"
  runtime     = "python3.12"
  timeout     = 30
  memory_size = 256

  environment {
    variables = {
      DOCUMENTS_TABLE         = aws_dynamodb_table.documents.name
      NOTIFICATIONS_TOPIC_ARN = aws_sns_topic.notifications.arn
    }
  }

  depends_on = [
    aws_iam_role_policy.lambda_logging,
    aws_iam_role_policy.lambda_document_processing
  ]

  tags = {
    Project     = "DocumentIntelligence"
    Environment = "Development"
    ManagedBy   = "Terraform"
  }
}

output "metadata_processor_function_arn" {
  value = aws_lambda_function.metadata_processor.arn
}
