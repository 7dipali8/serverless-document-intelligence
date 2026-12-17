# EC2 IAM Bootstrap - Terraform

This Terraform configuration manages the existing inline IAM policies
attached to the EC2 role `DocumentIntelligenceEC2Role`.

## Purpose

The bootstrap configuration makes the EC2 role's existing permissions
reproducible and version-controlled.

It manages these eight inline policies:

- DocumentIntelligenceDynamoDBReadPolicy
- DocumentIntelligenceInspectionPolicy
- DocumentIntelligenceLambdaDeploymentPolicy
- DocumentIntelligenceLambdaInvokePolicy
- DocumentIntelligenceS3UploadPolicy
- DocumentIntelligenceStepFunctionsPolicy
- DocumentIntelligenceTerraformPolicy
- DocumentIntelligenceUploadIntegrationPolicy

## Requirements

- Terraform >= 1.5
- AWS provider ~> 6.75.0
- AWS credentials with permission to inspect and manage the EC2 IAM role
- AWS region: ap-south-1

## Important state precautions

This configuration manages existing IAM policies. Import existing policies
before planning or applying.

The local Terraform state contains references to live AWS resources.
Do not delete it, commit it, or create a separate state for the same policies.

The EC2 instance role cannot modify its own inline IAM policies.
An authorized IAM administrator must perform any required IAM changes.

Do not destroy the EC2 role or its policies through this configuration.

## Initialize and validate

From this directory:

    terraform init
    terraform fmt -check
    terraform validate

## Import existing policies

Import each existing inline policy only if it is not already present
in the Terraform state.

Example:

    terraform import \
      'aws_iam_role_policy.ec2_permissions["DocumentIntelligenceDynamoDBReadPolicy"]' \
      'DocumentIntelligenceEC2Role:DocumentIntelligenceDynamoDBReadPolicy'

Repeat for the other seven policy names listed above.

Do not repeat imports for resources already present in state.

## Review changes

Always inspect the plan before applying:

    terraform plan

The current configuration includes DynamoDB Query permission for
document-history retrieval.

An authorized administrator must review and apply that IAM change.
Do not apply using the EC2 instance role.

## Security

- Never commit Terraform state files or backups.
- Never commit AWS credentials or secret files.
- Keep `.terraform.lock.hcl` in version control.
- Review every IAM permission change before applying.
