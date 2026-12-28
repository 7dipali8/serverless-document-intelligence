# Serverless Document Intelligence Platform

<p align="center">
  <img alt="AWS" src="https://img.shields.io/badge/AWS-Cloud%20Platform-orange">
  <img alt="Terraform" src="https://img.shields.io/badge/IaC-Terraform-7B42BC">
  <img alt="Python" src="https://img.shields.io/badge/Backend-Python%203.12-3776AB">
  <img alt="FastAPI" src="https://img.shields.io/badge/API-FastAPI-009688">
  <img alt="React" src="https://img.shields.io/badge/Frontend-React-61DAFB">
  <img alt="Tests" src="https://img.shields.io/badge/Backend%20tests-56%20passed-success">
</p>

**A full-stack, AWS-based document upload, validation, extraction, and processing platform.**

This project combines a React web application and FastAPI backend with an event-driven AWS document-processing pipeline. Users can create accounts, sign in, upload supported documents, view document records and extracted text, and share documents with other registered users.

The processing pipeline uses Amazon S3, AWS Lambda, AWS Step Functions, Amazon DynamoDB, Amazon SQS, Amazon SNS, and IAM. Terraform is used for the main serverless infrastructure and a separate EC2 IAM bootstrap configuration.

> **Project scope:** This is a general-purpose document intelligence platform. It is not limited to banking or financial documents.

---

## Table of contents

1. [Project objectives](#1-project-objectives)
2. [What was built](#2-what-was-built)
3. [Features](#3-features)
4. [Technology stack](#4-technology-stack)
5. [High-level architecture](#5-high-level-architecture)
6. [Project build journey](#6-project-build-journey)
7. [AWS infrastructure](#7-aws-infrastructure)
8. [Document-processing workflow](#8-document-processing-workflow)
9. [Frontend and backend](#9-frontend-and-backend)
10. [Repository structure](#10-repository-structure)
11. [Requirements](#11-requirements)
12. [AWS account and environment preparation](#12-aws-account-and-environment-preparation)
13. [EC2 host preparation](#13-ec2-host-preparation)
14. [IAM setup](#14-iam-setup)
15. [Terraform infrastructure deployment](#15-terraform-infrastructure-deployment)
16. [Lambda packaging and deployment](#16-lambda-packaging-and-deployment)
17. [FastAPI deployment](#17-fastapi-deployment)
18. [React frontend deployment](#18-react-frontend-deployment)
19. [Domain, load balancer, and HTTPS setup](#19-domain-load-balancer-and-https-setup)
20. [S3 CORS configuration](#20-s3-cors-configuration)
21. [Testing and verification](#21-testing-and-verification)
22. [API reference](#22-api-reference)
23. [File formats and processing limits](#23-file-formats-and-processing-limits)
24. [Security](#24-security)
25. [Troubleshooting](#25-troubleshooting)
26. [Known limitations](#26-known-limitations)
27. [Cost and cleanup](#27-cost-and-cleanup)
28. [Future improvements](#28-future-improvements)
29. [Architecture document](#29-architecture-document)
30. [Author](#30-author)

---

## 1. Project objectives

The project was built to demonstrate how a cloud-hosted application can accept documents and process them asynchronously using AWS managed services.

The main objectives were:

- Build a web application through which users can register, sign in, and manage documents.
- Upload documents directly to private Amazon S3 storage using presigned URLs.
- Trigger processing automatically when a new document arrives in S3.
- Validate uploaded documents before extraction.
- Extract text from common office and document formats.
- Store document metadata and processing results in DynamoDB.
- Orchestrate processing and error paths with AWS Step Functions.
- Publish processing notifications through SNS.
- Route workflow failure payloads to SQS and a configured dead-letter queue.
- Define repeatable AWS resources using Terraform.
- Deploy the web application and API on one EC2 host behind Nginx and an Application Load Balancer.
- Serve the application using a custom domain and HTTPS.

## 2. What was built

The completed implementation has two connected parts.

### A. User-facing application

- React 19 frontend built with Vite.
- FastAPI backend.
- User registration, login, logout, and profile operations.
- Bearer-token authentication.
- SQLite-backed user, token-revocation, and sharing data.
- Presigned S3 upload requests.
- Document listing and document details.
- Extracted text viewing.
- Document sharing and shared-document views.
- Nginx reverse proxy and static frontend hosting.
- systemd service for the FastAPI application.

### B. AWS document-processing platform

- Private S3 document bucket.
- S3 event notification for new uploads under `uploads/`.
- Upload-handler Lambda.
- Document-validator Lambda.
- Text-extraction Lambda.
- Metadata-processor Lambda.
- Step Functions STANDARD state machine.
- DynamoDB document table.
- SQS processing queue and DLQ.
- SNS notification topic.
- Lambda and Step Functions IAM roles and policies.
- Terraform configuration for the serverless processing resources.

### Deployment infrastructure configured separately

The deployed web entry point also uses:

- Amazon EC2.
- Nginx.
- Application Load Balancer.
- Target group and health check.
- AWS Certificate Manager public certificate.
- Route 53 DNS records.
- ALB and EC2 security groups.

The ALB, certificate, DNS records, target group, and security groups in the deployed environment were configured manually through the AWS Console. They are not all defined in the main Terraform directory.

## 3. Features

### User application

- Account registration before login.
- Login and logout.
- Authenticated API requests.
- Profile retrieval and profile name update.
- Upload supported documents.
- Dashboard and document history.
- Document filtering and detail pages.
- Extracted text display.
- Share documents with registered users.
- View documents shared with the current user.
- View documents shared by the current user.
- Theme and application settings UI.

### Document pipeline

- Event-driven S3 upload processing.
- File extension and content-type validation.
- File signature validation.
- Maximum upload-size validation.
- Duplicate detection.
- Step Functions workflow orchestration.
- Retry and catch handling for selected Lambda failures.
- Metadata updates in DynamoDB.
- SNS notification publishing.
- SQS failure routing and DLQ redrive configuration.

## 4. Technology stack

| Area | Technologies |
|---|---|
| Cloud | Amazon Web Services |
| Infrastructure as Code | Terraform |
| Frontend | React 19, Vite, React Router |
| Backend API | Python 3.12, FastAPI, Uvicorn |
| Authentication storage | SQLite |
| Object storage | Amazon S3 |
| Workflow | AWS Step Functions |
| Compute | AWS Lambda |
| Document metadata | Amazon DynamoDB |
| OCR integration | Amazon Textract |
| Messaging | Amazon SQS and Amazon SNS |
| Web server | Nginx |
| Host | Amazon EC2, Red Hat Enterprise Linux |
| DNS | Amazon Route 53 |
| TLS certificate | AWS Certificate Manager |
| Public entry point | Application Load Balancer |
| Testing | pytest, HTTPX, frontend ESLint/build |
| Version control | Git and GitHub |

---

## 5. High-level architecture

```mermaid
flowchart TB
    USER[User / Browser]
    R53[Route 53]
    ALB[Application Load Balancer<br/>HTTPS]
    EC2[EC2 Application Host]
    NGINX[Nginx]
    REACT[React Frontend]
    API[FastAPI API]
    SQLITE[(SQLite<br/>Accounts and Shares)]
    S3[(Private S3 Bucket)]
    UPLOAD[Upload Handler Lambda]
    SFN[Step Functions]
    VALIDATE[Validator Lambda]
    EXTRACT[Text Extraction Lambda]
    META[Metadata Processor Lambda]
    DDB[(DynamoDB)]
    SNS[SNS Topic]
    SQS[SQS Processing Queue]
    DLQ[SQS Dead-Letter Queue]

    USER --> R53 --> ALB --> EC2 --> NGINX
    NGINX --> REACT
    NGINX --> API
    API --> SQLITE
    API -->|Presigned URL| S3
    USER -->|Direct file upload| S3
    S3 -->|ObjectCreated event| UPLOAD
    UPLOAD -->|StartExecution| SFN
    SFN --> VALIDATE --> EXTRACT --> META
    META --> DDB
    META --> SNS
    SFN -->|Failure payload| SQS --> DLQ
```

For the full component-level architecture, workflow state diagram, and deployment topology, see [ARCHITECTURE.md](ARCHITECTURE.md).

## 6. Project build journey

This section records the implementation sequence from initial setup to deployment. It describes the actual project structure and deployment choices rather than implying every resource was created by one Terraform apply.

### Phase 1 — Repository and project foundation

1. Created the GitHub repository.
2. Set up the project directory on the EC2 host.
3. Organized source code into separate Lambda processor directories.
4. Added the Terraform infrastructure directory.
5. Added backend test files and test documents.
6. Added `.gitignore` rules for virtual environments, generated artifacts, databases, secrets, and Terraform state.
7. Added and maintained the project source in Git.

Clone the repository:

```bash
git clone https://github.com/7dipali8/serverless-document-intelligence.git
cd serverless-document-intelligence
```

### Phase 2 — EC2 host preparation

The application host was prepared on Amazon EC2 using Red Hat Enterprise Linux 10.3.

The deployed instance configuration used:

- Region: `ap-south-1` (Mumbai).
- Instance family/size: `t3.micro`.
- Root disk: 10 GiB encrypted gp3.
- 2 GiB swap configured.
- Nginx installed and enabled.
- Python virtual environment for the API.
- Node.js and npm for frontend builds.
- systemd to manage the API service.

Typical host preparation commands (package names may vary by RHEL image and repository availability):

```bash
sudo dnf update -y
sudo dnf install -y git nginx python3 python3-pip python3-devel gcc
sudo systemctl enable --now nginx
```

Install Node.js using an approved repository or installation method for the host, then verify:

```bash
node --version
npm --version
python3 --version
git --version
```

The project was deployed under:

```text
/opt/document-intelligence/serverless-document-intelligence
```

### Phase 3 — AWS identity and IAM

An EC2 IAM role named `DocumentIntelligenceEC2Role` was used for application-host AWS access and deployment operations.

The EC2 role's inline policies were organized under the separate bootstrap Terraform configuration:

```text
infrastructure/bootstrap/terraform/
```

The policy set covered areas such as:

- DynamoDB read/query access.
- AWS resource inspection.
- Lambda deployment and invocation.
- S3 upload integration.
- Step Functions operations.
- Terraform resource management.
- Upload integration.

The bootstrap README explains the import-first approach. Existing policies must be imported into the correct state before planning or applying. The EC2 role cannot update its own inline policies; an authorized IAM administrator must make IAM policy changes.

See [IAM setup](#14-iam-setup).

### Phase 4 — Serverless infrastructure with Terraform

The main Terraform configuration was created under:

```text
infrastructure/terraform/
```

It defines the document bucket, DynamoDB table, queues, SNS topic, Lambda execution role, Lambda functions, Step Functions state machine, permissions, and S3 event integration.

The Terraform configuration uses AWS region `ap-south-1`.

### Phase 5 — Lambda processing code

Four Lambda functions were implemented:

1. Upload handler — receives S3 object-created events and starts the state machine.
2. Validator — validates the uploaded object and creates the initial document record.
3. Text extraction processor — extracts text from supported formats.
4. Metadata processor — stores extraction results and publishes SNS notifications.

### Phase 6 — Step Functions orchestration

A STANDARD Step Functions state machine was added to coordinate validation, extraction, metadata processing, duplicate handling, rejection handling, retry logic, and failure routing.

### Phase 7 — API, authentication, and sharing

The FastAPI backend and SQLite authentication store were added.

The API supports registration, login, logout, profile operations, presigned uploads, document listing and retrieval, and document sharing.

### Phase 8 — React frontend

The React/Vite frontend was added with pages and components for authentication, dashboard, uploads, documents, extracted data, sharing, profile, settings, notifications, and processing-related views.

### Phase 9 — EC2 web deployment

Nginx was configured to serve the React production build and proxy `/api/` requests to Uvicorn on `127.0.0.1:8000`.

The FastAPI service was registered with systemd as `docintel-api.service`.

### Phase 10 — Public domain and HTTPS

The public web entry point was configured using an ALB, target group, ACM certificate, and Route 53 records.

The HTTP listener redirects to HTTPS. The target group health check uses `/api/health`.

### Phase 11 — Verification and GitHub

Backend tests, frontend lint/build checks, API health, domain routing, and deployment behavior were checked. Project source and infrastructure code were committed and pushed to GitHub.

---

## 7. AWS infrastructure

### Main Terraform-managed resources

| Resource | Purpose |
|---|---|
| S3 bucket | Stores uploaded documents privately. |
| S3 public access block | Prevents public bucket/object access. |
| S3 encryption configuration | Enables AES256 server-side encryption. |
| S3 lifecycle configuration | Expires stored objects after 30 days. |
| S3 CORS configuration | Allows browser upload requests from configured origins. |
| DynamoDB table | Stores document records and processing metadata. |
| SQS processing queue | Receives failure-routing payloads from Step Functions. |
| SQS DLQ | Receives messages after the processing queue redrive threshold. |
| SNS topic | Receives metadata-processor notification publishes. |
| Lambda execution role | Allows Lambda functions to call required AWS services. |
| Lambda logging policy | Allows CloudWatch Logs operations. |
| Four Lambda functions | Upload, validation, extraction, and metadata processing. |
| Step Functions role and policy | Allows state machine service integrations. |
| Step Functions state machine | Coordinates document processing. |
| Lambda permissions and S3 notification | Allow S3 to invoke the upload handler. |

### Important configured values

| Setting | Configuration |
|---|---|
| AWS region | `ap-south-1` |
| DynamoDB table | `DocumentIntelligenceDocuments` |
| S3 lifecycle | 30 days |
| SQS processing queue visibility timeout | 60 seconds |
| SQS processing queue retention | 4 days |
| SQS DLQ retention | 14 days |
| SQS redrive maximum receives | 3 |
| Lambda runtime | Python 3.12 |
| Lambda memory | 256 MB |
| Upload handler timeout | 30 seconds |
| Validator timeout | 30 seconds |
| Extraction timeout | 60 seconds |
| Metadata processor timeout | 30 seconds |

The S3 bucket name is generated using the AWS account ID and a Terraform random suffix. Do not hardcode a bucket name from one deployment into reusable documentation or source.

### Manually configured deployment resources

These resources were configured through the AWS Console in the deployed environment:

| Resource | Manual configuration purpose |
|---|---|
| EC2 instance | Hosts Nginx, React static files, and FastAPI. |
| Application Load Balancer | Public entry point for HTTP/HTTPS. |
| Target group | Forwards ALB traffic to EC2 port 80. |
| Health check | Uses `/api/health` and expects HTTP 200. |
| ACM certificate | Covers the root domain and `www` hostname. |
| Route 53 hosted zone | DNS hosting for the application domain. |
| DNS validation CNAMEs | Validate ACM certificate ownership. |
| Root A/ALIAS record | Routes the root domain to the ALB. |
| WWW record | Routes the `www` hostname to the root domain. |
| ALB security group | Allows inbound web traffic on ports 80 and 443. |
| EC2 security group | Allows required instance access and ALB-to-instance traffic. |

**Security improvement:** restrict SSH access to trusted administrator IP addresses. Prefer allowing application traffic to EC2 only from the ALB security group, rather than exposing the instance's web port broadly.

---

## 8. Document-processing workflow

1. A user signs in.
2. The frontend requests a presigned upload URL from FastAPI.
3. FastAPI validates filename, content type, and declared file size.
4. FastAPI generates a presigned S3 PUT URL and an object key under the user's `uploads/` prefix.
5. The browser uploads the file directly to S3.
6. S3 sends an `ObjectCreated` notification for the `uploads/` prefix to the upload-handler Lambda.
7. The upload handler calculates a deterministic document ID from the S3 bucket/key/ETag information and starts Step Functions.
8. The validator checks file metadata, key format, size, content type, file signature, and required identifiers.
9. The validator writes the initial `RECEIVED` record to DynamoDB with a conditional write to prevent duplicates.
10. Step Functions routes valid documents to the extraction Lambda.
11. The extraction Lambda extracts text based on the file format.
12. The metadata processor updates DynamoDB with extracted text, lines, line count, confidence information, timestamps, and notification status.
13. The metadata processor publishes to SNS.
14. Workflow failures are routed to the SQS processing queue. The queue redrive policy moves messages to the DLQ after three receives.

### State machine paths

- `RECEIVED` → extract text → process metadata → success.
- `DUPLICATE` → duplicate terminal success state.
- `REJECTED` → write rejection record → rejected terminal success state.
- Unhandled processing errors → failure payload to SQS → failed workflow state.
- If failure routing to SQS itself fails, the state machine follows its failure-queue-unavailable path.

---

## 9. Frontend and backend

### Frontend pages and capabilities

The frontend source is in `frontend/src/`.

Main areas include:

- Login and registration.
- Dashboard.
- Upload.
- Documents and document details.
- Extracted data.
- Shared documents.
- Profile and settings.
- Notifications.
- Processing monitor.
- Help/about.

The frontend uses React Router and API client modules under `frontend/src/api/`.

### FastAPI backend

Main files:

```text
src/api/main.py
src/api/auth_store.py
src/api/requirements.txt
```

The API uses Bearer authentication. Password hashes are generated using PBKDF2-HMAC-SHA256 with a random salt and 600,000 iterations. Tokens are signed with HMAC-SHA256 and can be revoked at logout. The deployed token lifetime is 12 hours.

SQLite stores registered users, revoked token IDs, and document-sharing records. DynamoDB stores document-processing records.

### API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check. |
| POST | `/api/auth/register` | Register a user. |
| POST | `/api/auth/login` | Authenticate a user. |
| POST | `/api/auth/logout` | Revoke current token. |
| GET | `/api/auth/me` | Get current profile. |
| PATCH | `/api/auth/me` | Update current profile. |
| POST | `/api/uploads/presign` | Generate presigned S3 upload URL. |
| GET | `/api/documents` | List document records. |
| GET | `/api/documents/{document_id}` | Get a document record. |
| POST | `/api/documents/{document_id}/shares` | Create a document share. |
| GET | `/api/documents/{document_id}/shares` | List document shares. |
| PATCH | `/api/documents/{document_id}/shares/{recipient_user_id}` | Update a share. |
| DELETE | `/api/documents/{document_id}/shares/{recipient_user_id}` | Revoke a share. |
| GET | `/api/shares/with-me` | List documents shared with the user. |
| GET | `/api/shares/by-me` | List documents shared by the user. |

The current API request models expose viewer-only share permissions.

---

## 10. Repository structure

```text
serverless-document-intelligence/
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── utils/
│   ├── package.json
│   └── vite.config.js
├── infrastructure/
│   ├── terraform/
│   │   ├── main.tf
│   │   ├── lambda_upload_handler.tf
│   │   ├── lambda_validator.tf
│   │   ├── lambda_textract_processor.tf
│   │   ├── lambda_metadata_processor.tf
│   │   ├── lambda_permissions.tf
│   │   └── step_functions.tf
│   └── bootstrap/
│       ├── README.md
│       └── terraform/
├── src/
│   ├── api/
│   │   ├── main.py
│   │   ├── auth_store.py
│   │   └── requirements.txt
│   ├── upload_handler/
│   │   └── lambda_function.py
│   ├── validation/
│   │   └── lambda_function.py
│   ├── textract_processor/
│   │   └── lambda_function.py
│   └── metadata_processor/
│       └── lambda_function.py
├── tests/
├── test-data/
├── build/
├── create_test_document.py
├── requirements-dev.txt
├── .gitignore
├── README.md
└── ARCHITECTURE.md
```

---

## 11. Requirements

### AWS requirements

- AWS account.
- Region selected for deployment: `ap-south-1`.
- IAM permissions to create and manage the required services.
- EC2 instance role for application and deployment access.
- S3, Lambda, Step Functions, DynamoDB, SQS, SNS, IAM, and CloudWatch Logs access.
- For the public website: EC2, ALB, target group, security groups, ACM, and Route 53.
- Textract service access if live image OCR is required.

### Local/EC2 software requirements

| Software | Purpose |
|---|---|
| Git | Clone and manage source code. |
| Python 3.12 | Backend and Lambda runtime compatibility. |
| pip and venv | Python dependencies and isolation. |
| Node.js/npm | Frontend dependency installation and build. |
| Terraform >= 1.5 | Infrastructure provisioning. |
| AWS CLI | AWS account and resource operations. |
| zip | Package Lambda deployment artifacts. |
| Nginx | Serve frontend and proxy API. |
| systemd | Keep FastAPI running as a service. |

### Python packages

The development requirements include:

- boto3
- pypdf
- python-docx
- openpyxl
- Pillow
- httpx
- pytest

The API requirements include:

- FastAPI
- Uvicorn

### Frontend packages

The frontend uses:

- React
- React DOM
- React Router
- Vite
- ESLint and React-related lint plugins
- lucide-react icons

---

## 12. AWS account and environment preparation

1. Sign in to the AWS account.
2. Select the deployment region, `ap-south-1`.
3. Confirm the account has permissions and service access for the planned resources.
4. Create or select the VPC and subnets for the EC2 instance and load balancer.
5. Plan the EC2 IAM role and security groups.
6. Keep AWS credentials out of Git and source files.
7. Set a billing budget or alerts before creating billable resources.

Use AWS CLI to verify the active identity and region:

```bash
aws sts get-caller-identity
aws configure get region
```

If the CLI region is not set, configure it or pass `--region ap-south-1` to commands.

## 13. EC2 host preparation

The deployed project uses one EC2 host for the React static site and FastAPI API.

### Connect to EC2

Use SSH from a trusted administrator machine:

```bash
ssh -i <your-key.pem> <ec2-user>@<ec2-public-dns-or-ip>
```

Do not commit the private key. Restrict inbound SSH in the EC2 security group to a trusted source.

### Prepare project directory

```bash
sudo mkdir -p /opt/document-intelligence
sudo chown "$USER":"$USER" /opt/document-intelligence
cd /opt/document-intelligence

git clone https://github.com/7dipali8/serverless-document-intelligence.git
cd serverless-document-intelligence
```

### Install host packages

On a RHEL-compatible host, package availability can vary by enabled repositories:

```bash
sudo dnf update -y
sudo dnf install -y git nginx python3 python3-pip python3-devel gcc zip unzip
sudo systemctl enable --now nginx
```

Install Node.js using a supported repository or approved installation method. Verify versions:

```bash
python3 --version
node --version
npm --version
terraform version
aws --version
```

### Create Python virtual environment

```bash
cd /opt/document-intelligence/serverless-document-intelligence

python3 -m venv .venv
source .venv/bin/activate

python -m pip install --upgrade pip
pip install -r requirements-dev.txt
pip install -r src/api/requirements.txt
```

## 14. IAM setup

### EC2 instance role

The deployed EC2 instance uses an IAM role named `DocumentIntelligenceEC2Role`.

The role was used for the AWS API operations required by the FastAPI application and deployment workflow. Permissions include access areas for DynamoDB, S3, Lambda, Step Functions, resource inspection, and Terraform operations.

### Bootstrap Terraform

The bootstrap configuration is separate from the main processing infrastructure:

```text
infrastructure/bootstrap/terraform/
```

Read its documentation first:

```bash
cat infrastructure/bootstrap/README.md
```

Initialize and validate:

```bash
cd infrastructure/bootstrap/terraform
terraform init
terraform fmt -check
terraform validate
```

The bootstrap configuration manages existing inline policies. Import each existing policy into the correct state before planning. The import format is documented in `infrastructure/bootstrap/README.md`.

Example import format:

```bash
terraform import \
  'aws_iam_role_policy.ec2_permissions["DocumentIntelligenceDynamoDBReadPolicy"]' \
  'DocumentIntelligenceEC2Role:DocumentIntelligenceDynamoDBReadPolicy'
```

Repeat only for policies not already present in that state. Do not import a resource twice.

Then review:

```bash
terraform plan
```

**Important:** The EC2 role cannot modify its own inline IAM policies. An authorized IAM administrator must apply IAM policy changes. Never create a second state for the same existing policies, and never destroy the EC2 role through the bootstrap configuration.

### Lambda execution role

The main Terraform stack creates a Lambda execution role with permissions for the processing services, including S3, DynamoDB, SQS, SNS, Textract, and CloudWatch Logs.

### Step Functions execution role

The state machine role allows Step Functions to invoke the Lambda processors and perform the configured DynamoDB and SQS service integrations.

## 15. Terraform infrastructure deployment

The main Terraform directory is:

```text
infrastructure/terraform/
```

### Initialize

```bash
cd /opt/document-intelligence/serverless-document-intelligence/infrastructure/terraform

terraform init
```

### Format and validate

```bash
terraform fmt -recursive
terraform fmt -check
terraform validate
```

### Review the plan

```bash
terraform plan
```

Read the entire plan. Confirm the AWS account, region, resource changes, and whether any resource is being replaced or destroyed.

### Apply

Only after reviewing and approving the plan:

```bash
terraform apply
```

### Inspect outputs

```bash
terraform output
terraform output documents_bucket_name
terraform output documents_table_name
terraform output processing_queue_url
terraform output dead_letter_queue_url
terraform output notifications_topic_arn
```

The bucket name is generated by Terraform. Use the output rather than assuming a fixed name.

### Important Terraform notes

- Main processing infrastructure is defined in `infrastructure/terraform/`.
- EC2 IAM bootstrap configuration is a separate Terraform project and state.
- The ALB, ACM certificate, Route 53, target group, and security groups used by the deployed website were configured manually in the AWS Console.
- Do not commit `.tfstate`, `.tfstate.backup`, credentials, or secret files.
- Keep `.terraform.lock.hcl` in version control.
- Use a protected remote state backend for a production deployment.

## 16. Lambda packaging and deployment

Terraform Lambda resources reference ZIP artifacts under:

```text
build/
```

The source functions are:

```text
src/upload_handler/lambda_function.py
src/validation/lambda_function.py
src/textract_processor/lambda_function.py
src/metadata_processor/lambda_function.py
```

The deployment ZIPs must contain each handler at the path expected by its Lambda handler setting, together with its required third-party dependencies.

Before packaging, inspect the configured Terraform artifact paths and handler values:

```bash
cd /opt/document-intelligence/serverless-document-intelligence

grep -RInE 'filename|handler|runtime|timeout|memory_size' infrastructure/terraform/lambda_*.tf
ls -lh build/
```

Check ZIP contents:

```bash
for f in build/*.zip; do
  echo "===== $f ====="
  unzip -l "$f" | head -40
done
```

Rebuild each ZIP using the dependency versions and directory layout expected by the corresponding Terraform resource. Do not package the whole repository or the `.venv` directory into a Lambda ZIP.

After preparing artifacts:

```bash
cd infrastructure/terraform
terraform plan
```

Review the plan and apply only the intended Lambda updates:

```bash
terraform apply
```

**Packaging caution:** the exact build command depends on the dependency set and packaging layout used for each Lambda. Verify the handler path and imports before uploading a ZIP. The ZIP artifact names referenced by Terraform are the source of truth for this repository.

## 17. FastAPI deployment

The API code is in:

```text
src/api/main.py
src/api/auth_store.py
```

The deployed systemd service is:

```text
docintel-api.service
```

### Environment configuration

The deployed service uses these settings:

```text
AWS_REGION=ap-south-1
DOCUMENTS_BUCKET=<Terraform documents_bucket_name output>
DOCUMENTS_TABLE=DocumentIntelligenceDocuments
AUTH_DB_PATH=<project path>/src/api/data/docintel.db
AUTH_TOKEN_TTL_SECONDS=43200
```

Set the authentication signing key securely using `AUTH_SECRET_KEY` or `JWT_SECRET`. Do not place the secret in Git or the frontend.

### Create runtime data directory

```bash
cd /opt/document-intelligence/serverless-document-intelligence
sudo mkdir -p src/api/data
sudo chmod 700 src/api/data
```

### Run API manually for a local check

With the virtual environment active and required environment variables set:

```bash
uvicorn src.api.main:app --host 127.0.0.1 --port 8000
```

Health check:

```bash
curl -i http://127.0.0.1:8000/api/health
```

### systemd service

The service runs Uvicorn on localhost port 8000. A deployment-specific service file is installed at:

```text
/etc/systemd/system/docintel-api.service
```

After changing the service unit:

```bash
sudo systemctl daemon-reload
sudo systemctl enable docintel-api.service
sudo systemctl restart docintel-api.service
sudo systemctl status docintel-api.service --no-pager
```

View logs:

```bash
sudo journalctl -u docintel-api.service -n 100 --no-pager
```

The service's `ReadWritePaths` must permit writes to the SQLite data directory.

## 18. React frontend deployment

The frontend is in:

```text
frontend/
```

### Install dependencies

```bash
cd /opt/document-intelligence/serverless-document-intelligence/frontend
npm ci
```

### Run checks

```bash
npm run lint
npm run build
```

### Publish build to Nginx document root

The deployed Nginx document root is `/usr/share/nginx/html`.

```bash
sudo rm -rf /usr/share/nginx/html/*
sudo cp -a dist/. /usr/share/nginx/html/
sudo nginx -t
sudo systemctl reload nginx
```

### Frontend API base URL

The API client uses the configured `VITE_API_BASE_URL` when present and otherwise uses `/api`. In the deployed Nginx setup, `/api/` is reverse-proxied to the local FastAPI process, so the frontend can use the same origin.

Do not put AWS credentials or backend authentication secrets in Vite environment variables. Vite variables are bundled into browser-accessible frontend assets.

## 19. Domain, load balancer, and HTTPS setup

This section documents the manual AWS Console deployment work.

The deployed application uses the custom domain:

- `nextdevopsprohub.cloud`
- `www.nextdevopsprohub.cloud`

### Step 1 — Route 53 hosted zone

1. Open AWS Route 53.
2. Create or select the public hosted zone for the domain.
3. Copy the four assigned Route 53 name servers.
4. At the domain registrar, replace the domain's nameservers with the Route 53 nameservers.
5. Wait for DNS delegation to propagate.

### Step 2 — Request ACM certificate

1. Open AWS Certificate Manager in the same region as the ALB.
2. Request a public certificate.
3. Add both the root domain and `www` hostname.
4. Choose DNS validation.
5. Create or allow ACM to create the validation CNAME records in Route 53.
6. Wait until certificate status is `Issued`.

The deployed certificate covered the root and `www` domain names.

### Step 3 — Create security groups

Create an ALB security group with inbound rules for:

| Protocol | Port | Source |
|---|---:|---|
| TCP | 80 | `0.0.0.0/0` |
| TCP | 443 | `0.0.0.0/0` |

For the EC2 security group, allow the ALB to reach the web server on port 80. SSH should be limited to trusted administrator IP addresses. Avoid opening application ports publicly when traffic should arrive through the ALB.

### Step 4 — Create target group

1. Open EC2 → Target Groups.
2. Create an instance target group.
3. Use HTTP on port 80.
4. Select the same VPC as the EC2 instance.
5. Set health check path to `/api/health`.
6. Set expected success code to `200`.
7. Register the application EC2 instance.
8. Confirm target health becomes healthy.

### Step 5 — Create Application Load Balancer

1. Open EC2 → Load Balancers.
2. Create an internet-facing Application Load Balancer.
3. Select at least two public subnets in different Availability Zones.
4. Attach the ALB security group.
5. Create an HTTP listener on port 80.
6. Create an HTTPS listener on port 443 and select the issued ACM certificate.
7. Forward HTTPS requests to the application target group.
8. Configure the HTTP listener to redirect to HTTPS using status code 301.

### Step 6 — Create DNS records

In Route 53:

1. Create an A/ALIAS record for the root domain pointing to the ALB.
2. Create a record for `www` pointing to the root hostname or ALB.
3. Verify both hostnames resolve to the intended application.

### Step 7 — Verify HTTPS

```bash
curl -I https://nextdevopsprohub.cloud
curl -I https://www.nextdevopsprohub.cloud
curl -i https://nextdevopsprohub.cloud/api/health
```

The application should be served over HTTPS and the API health endpoint should return HTTP 200.

**Ownership note:** these ALB, ACM, Route 53, target group, and security-group steps were performed manually in the AWS Console in the deployed environment. They are not automatically created by the main Terraform configuration in this repository.

## 20. S3 CORS configuration

The browser uploads documents directly to S3 using presigned PUT URLs. The bucket CORS configuration must allow the deployed website origin.

The Terraform CORS configuration permits:

- Methods: PUT, GET, HEAD.
- Headers: `*`.
- Exposed response header: `ETag`.
- Configured website origins: the deployed domain names and the configured development origin.

When changing the domain, update the allowed origins in Terraform, review the plan, and apply the CORS change.

After changing CORS, test a real presigned upload from the browser. A successful API presign response does not prove the browser's S3 PUT will pass CORS.

## 21. Testing and verification

### Backend tests

From the repository root:

```bash
source .venv/bin/activate
python -m pytest -q
```

The last recorded full backend test run completed with:

```text
56 passed
```

The test suite includes API authentication/sharing, upload handling, validation, metadata processing, extraction, and workflow validation tests.

### Frontend lint and build

```bash
cd frontend
npm ci
npm run lint
npm run build
```

### API health

On the EC2 host:

```bash
curl -i http://127.0.0.1:8000/api/health
curl -i http://127.0.0.1/api/health
```

### Service health

```bash
sudo systemctl status docintel-api.service --no-pager
sudo systemctl status nginx --no-pager
sudo journalctl -u docintel-api.service -n 100 --no-pager
```

### AWS workflow verification

Check:

- S3 object appears under the expected `uploads/` prefix.
- S3 event invokes the upload-handler Lambda.
- Upload-handler starts a Step Functions execution.
- Step Functions execution reaches the expected terminal state.
- DynamoDB record contains the expected status and metadata.
- SNS topic receives a publish from the metadata processor.
- Failure messages are sent to SQS when the workflow follows its failure-routing path.
- Messages that reach the configured receive threshold are moved to the DLQ.

### Browser verification

- Register a new account.
- Sign in.
- Upload a supported document.
- Check document history.
- Open the document and inspect extracted text.
- Test sharing with another registered account.
- Sign in as the recipient and verify the shared-document view.
- Test the root and `www` HTTPS domain.

## 22. API reference

All protected routes require:

```http
Authorization: Bearer <access_token>
```

### Registration

```http
POST /api/auth/register
Content-Type: application/json
```

Example request:

```json
{
  "full_name": "Example User",
  "email": "user@example.com",
  "password": "replace-with-a-strong-password"
}
```

### Login

```http
POST /api/auth/login
Content-Type: application/json
```

Example request:

```json
{
  "email": "user@example.com",
  "password": "replace-with-a-strong-password"
}
```

### Presigned upload

```http
POST /api/uploads/presign
Authorization: Bearer <access_token>
Content-Type: application/json
```

Example request:

```json
{
  "filename": "sample.pdf",
  "content_type": "application/pdf",
  "file_size": 12345
}
```

The API returns a presigned S3 URL and object key. The browser then uploads the file bytes to S3 using the returned URL and the required HTTP method/headers. The presign endpoint does not itself upload the file.

### Health check

```bash
curl -i https://nextdevopsprohub.cloud/api/health
```

## 23. File formats and processing limits

| File format | Extraction implementation |
|---|---|
| TXT | UTF-8 text decoding, including BOM support |
| PDF | `pypdf` embedded text extraction |
| DOCX | `python-docx` paragraphs and tables |
| XLSX | `openpyxl` workbook and cell extraction |
| PNG/JPG/JPEG | Amazon Textract `DetectDocumentText` integration |

Limits:

- Maximum upload size: 5 MB.
- Maximum extracted text: 50,000 characters.
- Scanned PDF OCR is not implemented.
- Image OCR integration exists, but live OCR verification is pending Textract account access.

Processing statuses:

| Status | Meaning |
|---|---|
| `RECEIVED` | Passed validation and was registered for processing. |
| `EXTRACTED` | Text extraction returned one or more lines. |
| `NO_TEXT_FOUND` | Extraction completed but no text was found. |
| `REJECTED` | Validator rejected the file. |
| `DUPLICATE` | Duplicate document was identified. |

## 24. Security

Implemented controls include:

- S3 Block Public Access.
- S3 AES256 server-side encryption.
- DynamoDB server-side encryption.
- IAM roles for AWS service permissions.
- File size, extension, content type, and signature checks.
- Bearer-token authentication for protected API routes.
- PBKDF2-HMAC-SHA256 password hashing with random salts.
- HMAC-SHA256 signed authentication tokens.
- Token revocation on logout.
- Git ignore rules for local secrets, databases, and Terraform state.

### Files that must never be committed

- AWS access keys or credentials.
- `src/api/data/docintel.db`.
- `src/api/data/docintel.secret`.
- `*.tfstate`.
- `*.tfstate.backup`.
- `.env` files containing secrets.
- EC2 private SSH keys.

Check before committing:

```bash
git status --short
git check-ignore -v src/api/data/docintel.db
git check-ignore -v src/api/data/docintel.secret
git check-ignore -v infrastructure/bootstrap/terraform/terraform.tfstate
```

### Production hardening recommendations

- Restrict SSH ingress to known administrator addresses.
- Allow EC2 web ingress from the ALB security group.
- Use least-privilege IAM permissions.
- Store signing keys in a managed secret store.
- Back up the host-local SQLite database.
- Use a protected remote Terraform state backend.
- Configure CloudWatch alarms and log retention.
- Add API rate limiting and abuse protection.
- Configure SNS subscriptions and delivery monitoring.

## 25. Troubleshooting

### API health endpoint fails

```bash
sudo systemctl status docintel-api.service --no-pager
sudo journalctl -u docintel-api.service -n 150 --no-pager
curl -i http://127.0.0.1:8000/api/health
```

Check the service environment, virtual environment path, Python dependencies, SQLite directory permissions, and AWS IAM access.

### Nginx returns 502

```bash
sudo nginx -t
sudo systemctl status nginx --no-pager
sudo systemctl status docintel-api.service --no-pager
sudo journalctl -u docintel-api.service -n 100 --no-pager
```

Confirm Uvicorn is listening on `127.0.0.1:8000` and Nginx proxies `/api/` to that address.

### Browser upload fails

Check:

- Presigned URL is still valid.
- S3 CORS includes the exact browser origin.
- Browser sends the HTTP method and required headers expected by the presigned URL.
- S3 bucket and API use the intended AWS region.
- EC2/API IAM role can generate presigned URLs for the target bucket/key.
- File size and content type pass API validation.

### Document list API returns an AWS permission error

Check the EC2 role's DynamoDB permissions, especially `dynamodb:Query` for list/history retrieval. Review the bootstrap policy configuration and have an authorized IAM administrator apply the necessary change.

### Step Functions execution fails

Inspect the execution history and the CloudWatch logs for the relevant Lambda. Check the Lambda artifact, handler name, environment variables, IAM permissions, and input shape.

### Textract returns SubscriptionRequiredException

The image OCR code calls Textract, but the AWS account must have access to the relevant Textract operation. This is an AWS account/service-access issue, not evidence that the other document extraction paths are unavailable.

### HTTPS or domain does not work

Check:

- Route 53 records and nameserver delegation.
- ACM certificate status and domain coverage.
- ALB listener rules and certificate selection.
- Target group health.
- ALB and EC2 security group rules.
- Nginx service and `/api/health` response.

## 26. Known limitations

1. Live image OCR has not been verified because the tested AWS account returned `SubscriptionRequiredException` from Textract.
2. Scanned PDF OCR is not implemented.
3. SNS publishing is implemented, but email delivery requires a subscription and endpoint confirmation.
4. Authentication and sharing records are stored in local SQLite on the EC2 host; this is not a multi-instance highly available design.
5. File size is limited to 5 MB and extracted text to 50,000 characters.
6. ALB, ACM, Route 53, target group, and security groups were configured manually and are not all represented in the main Terraform stack.
7. The current API share request models constrain share permissions to viewer.
8. AWS usage can incur charges.

## 27. Cost and cleanup

AWS resources may incur charges even when the application is not actively used. Review the current AWS pricing and billing console for EC2, EBS, ALB, S3, DynamoDB, Lambda, Step Functions, Textract, SNS, SQS, data transfer, and Route 53.

Before deleting anything:

1. Identify every resource in the account and region.
2. Check whether the resource is managed by the main Terraform state, bootstrap Terraform state, or was created manually.
3. Back up any documents and application data that must be retained.
4. Review dependencies such as ALB listeners, target groups, certificates, DNS records, S3 notifications, and IAM roles.
5. Review `terraform plan -destroy` carefully before any Terraform destruction.
6. Remove manually created resources separately and in dependency-safe order.
7. Verify that no billable resources remain.

Do not delete Terraform state before the resources it tracks have been intentionally handled. Do not run destructive cleanup commands without reviewing the exact plan.

## 28. Future improvements

- Complete live Textract OCR verification.
- Add scanned-PDF OCR.
- Move SQLite account and sharing storage to a managed database or identity provider.
- Add SNS subscriptions and end-to-end delivery monitoring.
- Add dashboards, alarms, structured logs, and tracing.
- Manage ALB, ACM, Route 53, target groups, and security groups through Terraform.
- Add CI/CD for tests, frontend deployment, Lambda packaging, and Terraform validation.
- Add backup and disaster-recovery procedures.
- Add rate limiting and stronger production security controls.

## 29. Architecture document

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for:

- System context diagram.
- Public web deployment topology.
- Authenticated upload sequence.
- Step Functions processing workflow.
- Lambda responsibilities.
- Data stores and messaging.
- IAM and infrastructure boundaries.
- Security and known limitations.

## 30. Author

**Dipali Dehankar**

- GitHub: [@7dipali8](https://github.com/7dipali8)
- Repository: [serverless-document-intelligence](https://github.com/7dipali8/serverless-document-intelligence)


---

<p align="center">
  Built with AWS, Terraform, Python, FastAPI, and React.
</p>
