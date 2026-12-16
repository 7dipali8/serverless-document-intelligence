# Serverless Document Intelligence and Automated Processing System

[![AWS](https://img.shields.io/badge/Cloud-AWS-orange)](https://aws.amazon.com/)
[![Python](https://img.shields.io/badge/Language-Python-blue)](https://www.python.org/)
[![Terraform](https://img.shields.io/badge/IaC-Terraform-purple)](https://www.terraform.io/)
[![Tests](https://img.shields.io/badge/Tests-52%20Passed-success)]()

An AWS-based serverless application that automates document uploads, validation, text extraction, metadata storage, and processing notifications.

## Project Overview

This project demonstrates how AWS serverless services can be integrated to build an automated document-processing workflow.

Users upload documents to Amazon S3. An S3 event triggers an AWS Lambda function, which starts an AWS Step Functions workflow. The workflow validates the document, extracts its content, and stores processing metadata in Amazon DynamoDB.

Amazon SQS and a Dead Letter Queue (DLQ) provide a foundation for handling processing failures.

## Architecture

```mermaid
flowchart TD
    A[Document Upload] --> B[Amazon S3]
    B --> C[Upload Handler Lambda]
    C --> D[AWS Step Functions]
    D --> E[Document Validator Lambda]
    E --> F[Textract / Text Extraction]
    F --> G[Metadata Processor Lambda]
    G --> H[Amazon DynamoDB]
    G --> I[Amazon SNS]
    D --> J[Amazon SQS]
    J --> K[Dead Letter Queue]
```

## AWS Services Used

| Service | Purpose |
|---|---|
| Amazon S3 | Document storage |
| AWS Lambda | Serverless processing |
| AWS Step Functions | Workflow orchestration |
| Amazon Textract | OCR integration for image documents |
| Amazon DynamoDB | Document metadata storage |
| Amazon SNS | Processing notifications |
| Amazon SQS | Message handling |
| Amazon SQS DLQ | Failure handling |
| AWS IAM | Roles and permissions |
| Amazon CloudWatch | AWS service logging |
| Terraform | Infrastructure as Code |

## Key Features

- Automated document upload through Amazon S3.
- Event-driven processing using S3 notifications.
- Workflow orchestration using AWS Step Functions.
- File validation and unsupported-format rejection.
- Duplicate document detection.
- Text extraction from supported document formats.
- Metadata storage in DynamoDB.
- SNS notification publishing.
- SQS and DLQ infrastructure for failure handling.
- Infrastructure provisioning using Terraform.
- Unit tests using Python unittest.

## Supported Document Formats

| Format | Processing |
|---|---|
| TXT | UTF-8 text extraction |
| PDF | Text extraction using pypdf |
| DOCX | Text extraction using python-docx |
| XLSX | Spreadsheet extraction using openpyxl |
| PNG / JPG / JPEG | Textract integration |

**Current limitations:**
- Maximum supported upload size: 5 MB.
- Extracted text is limited to 50,000 characters.
- PDF processing currently supports text-based PDFs; scanned PDF OCR is not implemented.
- Image OCR integration is present, but successful live OCR verification is pending AWS Textract service access.
- SNS publishing is implemented; email delivery requires an SNS subscription.
- Frontend, authentication, classification, and summarization are not currently implemented.

## Project Structure

```text
serverless-document-intelligence/
├── infrastructure/
│   └── terraform/
├── src/
│   ├── upload_handler/
│   ├── validation/
│   ├── textract_processor/
│   └── metadata_processor/
├── tests/
├── test-data/
├── create_test_document.py
├── requirements-dev.txt
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.12
- AWS account
- AWS CLI
- Terraform
- Appropriate AWS IAM permissions

## Local Setup and Testing

Clone the repository:

```bash
git clone https://github.com/7dipali8/serverless-document-intelligence.git
cd serverless-document-intelligence
```

Create and activate a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements-dev.txt
```

Run the unit tests:

```bash
python -m unittest discover -s tests -v
```

**Latest test result:** 52 tests passed.

## Infrastructure

Terraform configuration is maintained in `infrastructure/terraform/`.

The infrastructure uses Terraform to define AWS resources, including storage, compute, workflow orchestration, messaging, and IAM permissions.

Review the Terraform configuration and AWS account settings before planning or applying infrastructure changes.

## Security and Cost Considerations

- Amazon S3 Block Public Access is enabled.
- S3 server-side encryption is configured.
- DynamoDB encryption is enabled.
- IAM roles are used for service permissions.
- S3 lifecycle configuration expires stored uploads after 30 days.
- AWS usage may incur charges depending on service consumption.

## Project Status

**Status: Core implementation and AWS deployment completed.**

The application workflow, supported document extraction, metadata storage, infrastructure configuration, and automated tests have been implemented. Live image OCR verification remains pending AWS Textract service access.

## Author

**Dipali Dehankar**

GitHub: [7dipali8](https://github.com/7dipali8)

---

If you find this project useful, feel free to explore the repository.
