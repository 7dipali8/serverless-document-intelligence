# Step Functions execution role
resource "aws_iam_role" "step_functions_execution" {
  name = "document-intelligence-step-functions-execution"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "states.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })

  tags = local.common_tags
}

# Permissions for workflow Lambda invocations and failure routing
resource "aws_iam_role_policy" "step_functions_execution" {
  name = "document-intelligence-step-functions-policy"
  role = aws_iam_role.step_functions_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "InvokeProcessingLambdas"
        Effect = "Allow"
        Action = ["lambda:InvokeFunction"]
        Resource = [
          aws_lambda_function.document_validator.arn,
          aws_lambda_function.textract_processor.arn,
          aws_lambda_function.metadata_processor.arn
        ]
      },
      {
        Sid      = "RouteWorkflowFailures"
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = aws_sqs_queue.processing.arn
      },
      {
        Sid      = "PersistRejectedDocuments"
        Effect   = "Allow"
        Action   = ["dynamodb:PutItem"]
        Resource = aws_dynamodb_table.documents.arn
      }
    ]
  })
}

# Document processing state machine
resource "aws_sfn_state_machine" "document_processing" {
  name     = "document-intelligence-processing"
  role_arn = aws_iam_role.step_functions_execution.arn
  type     = "STANDARD"

  definition = jsonencode({
    Comment = "Validate, extract, store, and notify for uploaded documents."
    StartAt = "ValidateDocument"

    States = {
      ValidateDocument = {
        Type     = "Task"
        Resource = "arn:aws:states:::lambda:invoke"

        Parameters = {
          FunctionName = aws_lambda_function.document_validator.arn
          "Payload.$"  = "$"
        }

        ResultSelector = {
          "result.$" = "$.Payload.result"
        }

        ResultPath = "$.validation"

        Retry = [{
          ErrorEquals = [
            "Lambda.ServiceException",
            "Lambda.AWSLambdaException",
            "Lambda.SdkClientException",
            "Lambda.TooManyRequestsException"
          ]
          IntervalSeconds = 2
          MaxAttempts     = 3
          BackoffRate     = 2
        }]

        Catch = [{
          ErrorEquals = ["States.ALL"]
          ResultPath  = "$.failure"
          Next        = "RouteFailure"
        }]

        Next = "CheckValidation"
      }

      CheckValidation = {
        Type = "Choice"

        Choices = [
          {
            Variable     = "$.validation.result.status"
            StringEquals = "RECEIVED"
            Next         = "ExtractText"
          },
          {
            Variable     = "$.validation.result.status"
            StringEquals = "DUPLICATE"
            Next         = "DuplicateDocument"
          },
          {
            Variable     = "$.validation.result.status"
            StringEquals = "REJECTED"
            Next         = "RejectedDocument"
          }
        ]

        Default = "RouteFailure"
      }

      ExtractText = {
        Type     = "Task"
        Resource = "arn:aws:states:::lambda:invoke"

        Parameters = {
          FunctionName = aws_lambda_function.textract_processor.arn
          Payload = {
            "bucket.$"      = "$.bucket"
            "object_key.$"  = "$.object_key"
            "user_id.$"     = "$.user_id"
            "document_id.$" = "$.document_id"
          }
        }

        ResultSelector = {
          "statusCode.$" = "$.Payload.statusCode"
          "body.$"       = "$.Payload.body"
        }

        ResultPath = "$.textract"

        Retry = [{
          ErrorEquals = [
            "Lambda.ServiceException",
            "Lambda.AWSLambdaException",
            "Lambda.SdkClientException",
            "Lambda.TooManyRequestsException"
          ]
          IntervalSeconds = 2
          MaxAttempts     = 3
          BackoffRate     = 2
        }]

        Catch = [{
          ErrorEquals = ["States.ALL"]
          ResultPath  = "$.failure"
          Next        = "RouteFailure"
        }]

        Next = "CheckExtraction"
      }

      CheckExtraction = {
        Type = "Choice"

        Choices = [{
          Variable      = "$.textract.statusCode"
          NumericEquals = 200
          Next          = "ProcessMetadata"
        }]

        Default = "RouteFailure"
      }

      ProcessMetadata = {
        Type     = "Task"
        Resource = "arn:aws:states:::lambda:invoke"

        Parameters = {
          FunctionName = aws_lambda_function.metadata_processor.arn
          Payload = {
            "user_id.$"     = "$.user_id"
            "document_id.$" = "$.document_id"
            "bucket.$"      = "$.bucket"
            "object_key.$"  = "$.object_key"
            "extraction.$"  = "$.textract.body"
          }
        }

        ResultPath = "$.metadata"

        Retry = [{
          ErrorEquals = [
            "Lambda.ServiceException",
            "Lambda.AWSLambdaException",
            "Lambda.SdkClientException",
            "Lambda.TooManyRequestsException"
          ]
          IntervalSeconds = 2
          MaxAttempts     = 3
          BackoffRate     = 2
        }]

        Catch = [{
          ErrorEquals = ["States.ALL"]
          ResultPath  = "$.failure"
          Next        = "RouteFailure"
        }]

        Next = "ProcessingSucceeded"
      }

      ProcessingSucceeded = {
        Type = "Succeed"
      }

      DuplicateDocument = {
        Type = "Succeed"
      }

      RejectedDocument = {
        Type     = "Task"
        Resource = "arn:aws:states:::dynamodb:putItem"

        Parameters = {
          TableName = aws_dynamodb_table.documents.name

          Item = {
            user_id = {
              "S.$" = "$.user_id"
            }

            document_id = {
              "S.$" = "$.validation.result.document_id"
            }

            bucket = {
              "S.$" = "$.bucket"
            }

            object_key = {
              "S.$" = "$.object_key"
            }

            status = {
              S = "REJECTED"
            }

            rejection_reason = {
              "S.$" = "$.validation.result.reason"
            }

            created_at = {
              "S.$" = "$$.Execution.StartTime"
            }
          }
        }

        ResultPath = null

        Catch = [{
          ErrorEquals = ["States.ALL"]
          ResultPath  = "$.failure"
          Next        = "RouteFailure"
        }]

        Next = "DocumentRejected"
      }

      DocumentRejected = {
        Type = "Succeed"
      }

      RouteFailure = {
        Type     = "Task"
        Resource = "arn:aws:states:::sqs:sendMessage"

        Parameters = {
          QueueUrl        = aws_sqs_queue.processing.url
          "MessageBody.$" = "States.JsonToString($)"
        }

        ResultPath = "$.failure_queue_result"

        Catch = [{
          ErrorEquals = ["States.ALL"]
          ResultPath  = "$.failure_queue_error"
          Next        = "FailureQueueUnavailable"
        }]

        Next = "ProcessingFailed"
      }

      ProcessingFailed = {
        Type  = "Fail"
        Error = "DocumentProcessingFailed"
        Cause = "The workflow failed and its details were routed to the processing queue."
      }

      FailureQueueUnavailable = {
        Type  = "Fail"
        Error = "FailureRoutingFailed"
        Cause = "The workflow failed and the failure could not be sent to SQS."
      }
    }
  })

  depends_on = [
    aws_iam_role_policy.step_functions_execution
  ]

  tags = local.common_tags
}

output "document_processing_state_machine_arn" {
  value = aws_sfn_state_machine.document_processing.arn
}
