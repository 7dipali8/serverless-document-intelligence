# Document validation Lambda function
resource "aws_lambda_function" "document_validator" {
  function_name = "document-intelligence-validator"

  filename         = "${path.module}/../../build/document-validator.zip"
  source_code_hash = filebase64sha256("${path.module}/../../build/document-validator.zip")

  role    = aws_iam_role.lambda_execution.arn
  handler = "lambda_function.lambda_handler"
  runtime = "python3.12"

  timeout     = 30
  memory_size = 256

  environment {
    variables = {
      DOCUMENTS_TABLE = aws_dynamodb_table.documents.name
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

output "document_validator_function_arn" {
  value = aws_lambda_function.document_validator.arn
}
