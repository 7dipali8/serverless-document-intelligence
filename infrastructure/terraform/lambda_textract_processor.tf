resource "aws_lambda_function" "textract_processor" {
  function_name = "document-intelligence-textract-processor"

  filename = "${path.module}/../../build/textract-processor.zip"

  source_code_hash = filebase64sha256(
    "${path.module}/../../build/textract-processor.zip"
  )

  role        = aws_iam_role.lambda_execution.arn
  handler     = "lambda_function.lambda_handler"
  runtime     = "python3.12"
  timeout     = 60
  memory_size = 256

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

output "textract_processor_function_arn" {
  value = aws_lambda_function.textract_processor.arn
}
