# Allow the upload handler to start the document-processing workflow
resource "aws_iam_role_policy" "lambda_start_state_machine" {
  name = "document-intelligence-lambda-start-state-machine"
  role = aws_iam_role.lambda_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["states:StartExecution"]
      Resource = aws_sfn_state_machine.document_processing.arn
    }]
  })
}

# S3 upload event intake Lambda
resource "aws_lambda_function" "upload_handler" {
  function_name = "document-intelligence-upload-handler"

  filename = "${path.module}/../../build/upload-handler.zip"

  source_code_hash = filebase64sha256(
    "${path.module}/../../build/upload-handler.zip"
  )

  role        = aws_iam_role.lambda_execution.arn
  handler     = "lambda_function.lambda_handler"
  runtime     = "python3.12"
  timeout     = 30
  memory_size = 256

  environment {
    variables = {
      STATE_MACHINE_ARN = aws_sfn_state_machine.document_processing.arn
    }
  }

  depends_on = [
    aws_iam_role_policy.lambda_logging,
    aws_iam_role_policy.lambda_start_state_machine
  ]

  tags = local.common_tags
}

# Permit S3 to invoke the upload handler
resource "aws_lambda_permission" "allow_s3_upload_invoke" {
  statement_id   = "AllowS3UploadInvoke"
  action         = "lambda:InvokeFunction"
  function_name  = aws_lambda_function.upload_handler.function_name
  principal      = "s3.amazonaws.com"
  source_arn     = aws_s3_bucket.documents.arn
  source_account = data.aws_caller_identity.current.account_id
}

# Trigger intake processing for new objects under uploads/
resource "aws_s3_bucket_notification" "documents_upload" {
  bucket = aws_s3_bucket.documents.id

  lambda_function {
    lambda_function_arn = aws_lambda_function.upload_handler.arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "uploads/"
  }

  depends_on = [
    aws_lambda_permission.allow_s3_upload_invoke
  ]
}

output "upload_handler_function_arn" {
  value = aws_lambda_function.upload_handler.arn
}
