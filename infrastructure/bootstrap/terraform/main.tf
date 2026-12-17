terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75.0"
    }
  }
}

provider "aws" {
  region = "ap-south-1"
}

locals {
  role_name = "DocumentIntelligenceEC2Role"

  policies = toset([
    "DocumentIntelligenceDynamoDBReadPolicy",
    "DocumentIntelligenceInspectionPolicy",
    "DocumentIntelligenceLambdaDeploymentPolicy",
    "DocumentIntelligenceLambdaInvokePolicy",
    "DocumentIntelligenceS3UploadPolicy",
    "DocumentIntelligenceStepFunctionsPolicy",
    "DocumentIntelligenceTerraformPolicy",
    "DocumentIntelligenceUploadIntegrationPolicy"
  ])
}

resource "aws_iam_role_policy" "ec2_permissions" {
  for_each = local.policies

  name   = each.value
  role   = local.role_name
  policy = file("${path.module}/policies/${each.value}.json")
}
