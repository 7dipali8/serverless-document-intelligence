
# Serverless Document Intelligence and Automated Processing System

[![AWS](https://img.shields.io/badge/Cloud-AWS-orange)](https://aws.amazon.com/)
[![Python](https://img.shields.io/badge/Language-Python-blue)](https://www.python.org/)
[![Terraform](https://img.shields.io/badge/IaC-Terraform-7B42BC)](https://www.terraform.io/)
[![Architecture](https://img.shields.io/badge/Architecture-Serverless-green)](https://aws.amazon.com/serverless/)

**An event-driven document processing application designed to automate
document validation, text extraction, metadata storage, and
notifications using AWS managed services.**

> **Project status: In development.** This README describes the intended
> design and development plan. Mark features as implemented only after
> deploying and testing them in AWS.

## Table of Contents

-   [1. Introduction](#1-introduction)
-   [2. Problem Statement](#2-problem-statement)
-   [3. Objectives](#3-objectives)
-   [4. Solution Overview](#4-solution-overview)
-   [5. Architecture](#5-architecture)
-   [6. AWS Services](#6-aws-services)
-   [7. Processing Workflow](#7-processing-workflow)
-   [8. Repository Structure](#8-repository-structure)
-   [9. Prerequisites](#9-prerequisites)
-   [10. Local Setup](#10-local-setup)
-   [11. AWS Configuration](#11-aws-configuration)
-   [12. Deployment Plan](#12-deployment-plan)
-   [13. Data Model](#13-data-model)
-   [14. Reliability and Error
    Handling](#14-reliability-and-error-handling)
-   [15. Security](#15-security)
-   [16. Monitoring](#16-monitoring)
-   [17. Testing](#17-testing)
-   [18. Cost Management](#18-cost-management)
-   [19. Implementation Status](#19-implementation-status)
-   [20. Future Enhancements](#20-future-enhancements)
-   [21. Troubleshooting](#21-troubleshooting)
-   [22. Cleanup](#22-cleanup)
-   [23. Author](#23-author)

------------------------------------------------------------------------

## 1. Introduction

The Serverless Document Intelligence and Automated Processing System is
a cloud-based application that aims to automate the processing of
uploaded documents using AWS serverless services.

A user uploads a supported document to an Amazon S3 bucket. The upload
event starts an automated workflow. AWS Lambda functions validate the
document and coordinate text extraction using Amazon Textract. The
extracted information and document metadata are stored in Amazon
DynamoDB. Amazon SNS can publish processing notifications, while Amazon
SQS can support asynchronous failure handling and dead-letter queues.
Amazon CloudWatch provides logs, metrics, and alarms.

The project demonstrates serverless computing, event-driven
architecture, cloud automation, infrastructure as code, and AWS
monitoring.

## 2. Problem Statement

Manual document processing often requires people to: - Receive and store
files. - Check file types and validity. - Read documents and extract
relevant information. - Enter extracted information into another
system. - Notify users or administrators about processing results. -
Investigate failures and repeat unsuccessful work.

These activities can be repetitive and difficult to scale. This project
explores how AWS managed services can automate these stages through
event-driven processing.

## 3. Objectives

1.  Store uploaded documents in Amazon S3.
2.  Trigger processing automatically when a document is uploaded.
3.  Validate file type, size, and required input details.
4.  Extract text from supported documents using Amazon Textract.
5.  Orchestrate processing stages using AWS Step Functions.
6.  Store document metadata and results in DynamoDB.
7.  Publish processing notifications using Amazon SNS.
8.  Use Amazon SQS and a dead-letter queue where asynchronous message
    handling is required.
9.  Monitor logs, metrics, and failures using CloudWatch.
10. Provision repeatable AWS infrastructure using Terraform.
11. Test application logic and verify the deployed workflow.

## 4. Solution Overview

The proposed solution uses managed AWS services instead of a
continuously running server.

1.  A client uploads a document to a private S3 bucket.
2.  An S3 object-created event invokes an intake Lambda function.
3.  The intake function starts a Step Functions state machine.
4.  The workflow validates the document.
5.  The extraction stage invokes the appropriate Textract operation.
6.  The application prepares the extracted information and stores a
    metadata record in DynamoDB.
7.  SNS publishes a success or failure notification.
8.  Configured retry and error paths handle transient and terminal
    failures.
9.  CloudWatch collects logs and metrics for monitoring.

**Recommended MVP scope:** Start with PNG and JPEG images using
Textract's synchronous text-detection API. Add PDF support later with an
asynchronous Textract workflow, job completion handling, result
pagination, and additional state transitions.

## 5. Architecture

### 5.1 Logical architecture

``` text
                 User / Client
                      |
                 Upload document
                      |
                      v
              Amazon S3 Input Bucket
                      |
               ObjectCreated event
                      |
                      v
                Intake Lambda
                      |
                Start execution
                      |
                      v
               AWS Step Functions
                      |
             +--------+---------+
             |                  |
             v                  v
       Validation Lambda   Extraction Lambda
                                |
                                v
                         Amazon Textract
                                |
                                v
                      Extracted Text / Data
                                |
                                v
                        Metadata Lambda
                                |
                                v
                         Amazon DynamoDB
                                |
                                v
                         Amazon SNS Topic
                                |
                         Email / Subscriber

 Failure paths: Step Functions Retry / Catch
                Amazon SQS DLQ where configured
 Monitoring:   CloudWatch Logs, Metrics, Alarms
 Access:       AWS IAM
 Infrastructure: Terraform
```

### 5.2 Architecture diagram

Add the final diagram as `architecture/architecture.png` after the AWS
workflow is implemented. The diagram should show the S3 bucket, event
trigger, Lambda functions, Step Functions, Textract, DynamoDB, SNS,
SQS/DLQ, CloudWatch, IAM, and Terraform.

Do not represent a component as deployed until it has been created and
verified.

## 6. AWS Services

  -----------------------------------------------------------------------
  Service                             Responsibility
  ----------------------------------- -----------------------------------
  Amazon S3                           Stores source documents and emits
                                      object-created events.

  AWS Lambda                          Runs intake, validation, extraction
                                      coordination, and metadata code.

  AWS Step Functions                  Coordinates processing stages,
                                      retries, and error transitions.

  Amazon Textract                     Extracts printed text and supported
                                      structured information.

  Amazon DynamoDB                     Stores document IDs, metadata,
                                      status, timestamps, and result
                                      references.

  Amazon SNS                          Publishes processing notifications
                                      to configured subscribers.

  Amazon SQS                          Provides message buffering and/or a
                                      dead-letter queue for configured
                                      consumers.

  Amazon CloudWatch                   Collects logs, metrics, and alarms.

  AWS IAM                             Controls access between AWS
                                      services using roles and policies.

  Terraform                           Defines cloud infrastructure as
                                      version-controlled code.

  Python                              Implements Lambda application
                                      logic.

  Git/GitHub                          Tracks source code, documentation,
                                      and project changes.
  -----------------------------------------------------------------------

## 7. Processing Workflow

### Step 1 --- Document upload

A user uploads a supported document to the private S3 input bucket. The
initial MVP targets PNG and JPEG images.

### Step 2 --- S3 event

S3 emits an object-created event for the configured bucket and prefix.
The event includes the bucket name and object key. The receiving Lambda
must have permission to be invoked by S3.

### Step 3 --- Intake Lambda

The intake function reads the event, extracts the object location,
creates a document identifier, and starts a Step Functions execution.

### Step 4 --- Validation

The validation stage checks the supported extension, file size,
empty-file condition, and required bucket/key values. Content-type
verification can be added as an additional check.

### Step 5 --- Text extraction

The extraction stage sends the S3 object location to Textract. For
supported image files, `DetectDocumentText` can return text-detection
blocks. PDF documents require an asynchronous operation and
job-completion handling.

### Step 6 --- Result processing

The application converts the Textract response into a predictable
structure containing the document ID, extracted text, source location,
status, and timestamps.

### Step 7 --- DynamoDB storage

The metadata stage writes the document record to DynamoDB. For large
extraction outputs, store the full result in S3 and save its object key
in DynamoDB rather than placing an unbounded text payload in one item.

### Step 8 --- Notification

SNS publishes the processing result. Email subscribers must confirm
their SNS subscription before receiving messages.

### Step 9 --- Failure handling

Step Functions retry rules handle selected transient errors. Catch
transitions route terminal failures. SQS can act as a DLQ for configured
asynchronous consumers; it does not automatically receive every Step
Functions failure without explicit integration.

### Step 10 --- Monitoring

CloudWatch collects Lambda logs, workflow execution information, service
metrics, and configured alarms. Use document IDs or execution IDs to
correlate events.

## 8. Repository Structure

``` text
serverless-document-intelligence/
├── src/
│   ├── upload_handler/
│   │   └── lambda_function.py
│   ├── validation/
│   │   └── lambda_function.py
│   ├── textract_processor/
│   │   └── lambda_function.py
│   └── metadata_storage/
│       └── lambda_function.py
├── step-functions/
│   └── document-workflow.json
├── infrastructure/
│   └── terraform/
│       ├── main.tf
│       ├── variables.tf
│       └── outputs.tf
├── tests/
│   └── test_validation.py
├── architecture/
│   └── architecture.png
├── requirements.txt
├── .gitignore
└── README.md
```

  -----------------------------------------------------------------------
  Path                                Purpose
  ----------------------------------- -----------------------------------
  `src/upload_handler/`               Receives S3 events and starts
                                      workflow executions.

  `src/validation/`                   Validates uploaded documents.

  `src/textract_processor/`           Contains Textract integration and
                                      extraction logic.

  `src/metadata_storage/`             Stores document metadata and
                                      status.

  `step-functions/`                   Contains the state machine
                                      definition.

  `infrastructure/terraform/`         Contains Terraform configuration.

  `tests/`                            Contains unit and integration
                                      tests.

  `architecture/`                     Contains the architecture diagram.
  -----------------------------------------------------------------------

## 9. Prerequisites

-   AWS account with permission to create the required resources.
-   AWS CLI v2.
-   Python 3.11 or a runtime supported by the selected Lambda
    configuration.
-   Terraform.
-   Git.
-   Visual Studio Code or another editor.
-   An IAM role or identity with appropriately scoped permissions.
-   A verified SNS subscription endpoint if email notifications are
    enabled.

Check installed tools:

``` bash
aws --version
python --version
terraform --version
git --version
```

Confirm that the required services and Textract operations are available
in the selected AWS region.

## 10. Local Setup

### 10.1 Clone the repository

``` bash
git clone https://github.com/7dipali8/serverless-document-intelligence.git
cd serverless-document-intelligence
```

### 10.2 Create a virtual environment

Windows Git Bash:

``` bash
python -m venv .venv
source .venv/Scripts/activate
```

Linux/macOS:

``` bash
python3 -m venv .venv
source .venv/bin/activate
```

### 10.3 Install dependencies

``` bash
pip install -r requirements.txt
```

### 10.4 Run unit tests

``` bash
python -m pytest -q
```

Local tests validate application logic. They do not prove that AWS
resources, IAM permissions, event triggers, or deployed workflows are
configured correctly.

## 11. AWS Configuration

### 11.1 Configure AWS CLI

For local development, configure an approved AWS CLI profile:

``` bash
aws configure
```

Verify the active identity:

``` bash
aws sts get-caller-identity
```

Prefer temporary credentials or IAM Identity Center where possible.
Never commit access keys, secret keys, tokens, or passwords.

### 11.2 Example environment variables

Set only the variables required by each deployed Lambda function.

  -----------------------------------------------------------------------
  Variable                            Purpose
  ----------------------------------- -----------------------------------
  `STATE_MACHINE_ARN`                 State machine ARN started by the
                                      intake function.

  `DOCUMENTS_TABLE`                   DynamoDB table name for document
                                      metadata.

  `SNS_TOPIC_ARN`                     SNS topic ARN for notifications.

  `MAX_FILE_SIZE_BYTES`               Maximum permitted upload size.
  -----------------------------------------------------------------------

Use separate configuration and resource names for development and
production.

## 12. Deployment Plan

The Terraform directory is intended to contain the infrastructure
definition. Review all resources, permissions, and costs before
applying.

### 12.1 Initialize Terraform

``` bash
cd infrastructure/terraform
terraform init
```

### 12.2 Format and validate

``` bash
terraform fmt -recursive
terraform validate
```

### 12.3 Review the plan

``` bash
terraform plan
```

### 12.4 Apply reviewed infrastructure

``` bash
terraform apply
```

Apply only after checking which resources will be created, changed, or
destroyed.

### 12.5 Configure application integrations

After infrastructure is provisioned:

1.  Package and deploy Lambda functions.
2.  Configure the S3 event notification and Lambda invocation
    permission.
3.  Create the Step Functions state machine.
4.  Configure the state machine role and Lambda invocation permissions.
5.  Configure DynamoDB access.
6.  Configure SNS subscriptions and confirm the endpoint.
7.  Configure SQS redrive policy and DLQ if required.
8.  Configure CloudWatch logs, retention, metrics, and alarms.
9.  Upload a non-sensitive test document and verify each stage.

The starter Terraform and state machine files must be completed with
correct resources, permissions, and ARNs before deployment. They do not
by themselves deploy the complete application.

## 13. Data Model

A possible DynamoDB document record:

``` json
{
  "documentId": "generated-unique-id",
  "bucket": "your-private-input-bucket",
  "key": "uploads/sample-document.png",
  "status": "COMPLETED",
  "updatedAt": "2026-12-02T10:30:00Z",
  "resultObjectKey": "results/generated-unique-id.json"
}
```

  -----------------------------------------------------------------------
  Attribute                           Description
  ----------------------------------- -----------------------------------
  `documentId`                        Unique identifier for the
                                      processing request.

  `bucket`                            S3 bucket containing the original
                                      document.

  `key`                               S3 object key for the original
                                      document.

  `status`                            State such as `RECEIVED`,
                                      `PROCESSING`, `COMPLETED`, or
                                      `FAILED`.

  `updatedAt`                         Timestamp of the latest status
                                      update.

  `resultObjectKey`                   Optional S3 key containing full
                                      extraction output.
  -----------------------------------------------------------------------

Finalize the partition key, sort key, indexes, and retention policy with
the implementation.

## 14. Reliability and Error Handling

-   Validate input before invoking expensive processing.
-   Retry only transient errors, with bounded attempts and backoff.
-   Use Step Functions Catch transitions for terminal failures.
-   Configure SQS redrive policies for supported asynchronous consumers.
-   Make processing idempotent because events and workflows may be
    delivered or retried more than once.
-   Use stable document IDs and conditional writes or status checks.
-   Set timeouts based on the selected Textract operation.
-   Retrieve all Textract result pages when the API is paginated.
-   Store large extraction results in S3 and retain a reference in
    DynamoDB.

## 15. Security

-   Keep S3 buckets private and enable S3 Block Public Access.
-   Enable encryption at rest for S3 and DynamoDB.
-   Use TLS for data in transit.
-   Give each Lambda function only the IAM permissions it needs.
-   Scope policies to required actions and resources.
-   Never hard-code credentials or commit secrets.
-   Exclude `.env`, credential files, Terraform state, and secret
    variable files from Git.
-   Avoid logging document contents or personally identifiable
    information.
-   Define retention and deletion policies for documents and extracted
    results.
-   Review CloudWatch log access and retention.
-   Consider customer-managed KMS keys where required.

## 16. Monitoring

Use CloudWatch to monitor:

  Component        Signals
  ---------------- ----------------------------------------------------------------
  Lambda           Invocations, errors, duration, throttles, and timeouts.
  Step Functions   Failed, timed-out, and aborted executions.
  SQS              Queue depth and messages in the DLQ.
  Textract         API errors, throttling, and job failures.
  DynamoDB         Throttled requests and read/write metrics.
  SNS              Delivery failures where delivery status logging is configured.

Create alarms for meaningful failure conditions and route alarm
notifications to an SNS topic. Set log retention to manage costs.

## 17. Testing

### 17.1 Unit tests

Test: - A supported image or PDF filename. - An unsupported extension. -
An empty file. - A file larger than the configured limit. - Missing
bucket or object key.

Run:

``` bash
python -m pytest -q
```

### 17.2 AWS integration tests

  -----------------------------------------------------------------------
  Scenario                            Expected result
  ----------------------------------- -----------------------------------
  Upload supported image              S3 event invokes the intake
                                      function.

  Start workflow                      Step Functions execution is
                                      created.

  Upload unsupported file             Validation rejects the document.

  Process valid image                 Textract returns text-detection
                                      results.

  Store metadata                      A record appears in DynamoDB.

  Successful execution                SNS publishes a notification.

  Simulated handled failure           Workflow follows retry or catch
                                      path.

  Failed asynchronous message         Configured SQS DLQ receives it
                                      after redrive conditions.

  Inspect logs                        CloudWatch shows relevant execution
                                      details.
  -----------------------------------------------------------------------

Use sample documents that contain no sensitive personal or business
information.

## 18. Cost Management

AWS services may incur charges based on region, requests, data volume,
runtime, and retention.

Review pricing for: - S3 storage and requests. - Lambda invocations and
duration. - Textract pages processed. - Step Functions state
transitions. - DynamoDB requests and storage. - SNS and SQS requests. -
CloudWatch logs, metrics, and alarms. - KMS keys and requests, if used.

Cost-control practices: 1. Use a small number of test documents. 2.
Avoid repeated Textract calls while debugging. 3. Configure CloudWatch
log retention. 4. Set an AWS Budget and billing alerts. 5. Review
resources after each test session. 6. Remove unused project resources
after the demonstration. 7. Check retained S3 objects, log groups, and
other billable resources.

## 19. Implementation Status

Update this table as work is completed. Use "Implemented and tested"
only after verifying the feature.

  Feature                                       Status
  --------------------------------------------- ------------------
  GitHub repository and initial documentation   Created
  Project folder structure and starter files    Prepared
  S3 bucket deployment                          Not yet verified
  Lambda deployment and S3 trigger              Not yet verified
  Textract integration                          Not yet verified
  Step Functions orchestration                  Not yet verified
  DynamoDB persistence                          Not yet verified
  SNS notification                              Not yet verified
  SQS dead-letter queue                         Not yet verified
  CloudWatch monitoring and alarms              Not yet verified
  Complete Terraform deployment                 Not yet verified
  End-to-end integration tests                  Not yet verified

Add screenshots and test evidence after successful deployment. Ensure
that screenshots do not expose credentials, account secrets, or private
document information.

## 20. Future Enhancements

-   Add asynchronous PDF processing with Textract job completion
    handling.
-   Extract structured fields from invoices, forms, and receipts.
-   Add document classification and categorization.
-   Build a web interface to upload and view documents.
-   Add authentication and role-based access control.
-   Generate downloadable processing reports.
-   Add CI/CD deployment using GitHub Actions.
-   Add infrastructure tests and security scanning.
-   Build dashboards for processing volume, success rate, and failures.

## 21. Troubleshooting

  -----------------------------------------------------------------------
  Problem                             Checks
  ----------------------------------- -----------------------------------
  S3 upload does not invoke Lambda    Check event notification filters,
                                      Lambda resource permission, and
                                      bucket configuration.

  Lambda gets AccessDenied            Review its execution role and
                                      resource policies.

  Step Functions cannot invoke Lambda Review the state machine role and
                                      Lambda permissions.

  Textract rejects a document         Check file type, S3 location,
                                      region, API support, and IAM
                                      permissions.

  DynamoDB write fails                Check table name, key schema, and
                                      `PutItem` permissions.

  SNS email is not received           Confirm the email subscription and
                                      delivery configuration.

  SQS DLQ is empty                    Check producer/consumer integration
                                      and redrive policy; workflow errors
                                      do not automatically enter every
                                      queue.

  CloudWatch logs are missing         Check logging permissions, log
                                      group, region, and retention.

  Terraform plan fails                Check provider configuration,
                                      variable values, naming
                                      constraints, and AWS credentials.
  -----------------------------------------------------------------------

## 22. Cleanup

When testing is complete, remove resources that are no longer required
to avoid unexpected charges.

Before deleting: 1. Identify resources created specifically for this
project. 2. Check whether S3 contains documents that must be retained.
3. Review Terraform state and the proposed destroy plan. 4. Back up
required test results or logs. 5. Delete only project resources, not
unrelated account resources. 6. Verify removal and review billing.

If Terraform manages the resources, inspect:

``` bash
terraform plan -destroy
```

Only after confirming the plan targets the intended project resources
should you consider:

``` bash
terraform destroy
```

## 23. Author

**Dipali Dehankar**

GitHub: [7dipali8](https://github.com/7dipali8)

Project repository:
[serverless-document-intelligence](https://github.com/7dipali8/serverless-document-intelligence)

------------------------------------------------------------------------

**Note:** This README describes the intended architecture and
development plan. Keep implementation status, diagrams, deployment
instructions, and screenshots aligned with the code and AWS resources
that have actually been deployed and tested.

