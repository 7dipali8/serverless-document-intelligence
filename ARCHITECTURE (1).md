# Serverless Document Intelligence — Architecture

This document describes the implemented architecture of the Serverless Document Intelligence Platform. The README contains the project journey, requirements, setup commands, manual AWS deployment steps, testing, and operations. This file focuses on architecture and component responsibilities.

## 1. System context

```mermaid
flowchart TB
    USER[User / Browser]
    R53[Route 53]
    ALB[Application Load Balancer<br/>HTTPS listener]
    EC2[EC2 application host]
    NGINX[Nginx]
    FRONTEND[React static application]
    API[FastAPI / Uvicorn]
    SQLITE[(SQLite<br/>users, revoked tokens, shares)]
    S3[(Private Amazon S3)]
    UP[Upload Handler Lambda]
    SFN[AWS Step Functions]
    VAL[Validator Lambda]
    EXT[Text Extraction Lambda]
    META[Metadata Processor Lambda]
    DDB[(Amazon DynamoDB<br/>document metadata)]
    SNS[Amazon SNS]
    SQS[Amazon SQS processing queue]
    DLQ[Amazon SQS DLQ]

    USER --> R53 --> ALB --> EC2 --> NGINX
    NGINX --> FRONTEND
    NGINX --> API
    API --> SQLITE
    API -->|Generate presigned URL| S3
    USER -->|Direct presigned PUT| S3
    S3 -->|ObjectCreated event| UP
    UP -->|StartExecution| SFN
    SFN --> VAL --> EXT --> META
    META --> DDB
    META --> SNS
    SFN -->|Failure payload| SQS --> DLQ
```

## 2. Public web application topology

```mermaid
flowchart TD
    B[Browser]
    DNS[Route 53 hosted zone]
    ALB[Internet-facing Application Load Balancer]
    CERT[ACM public certificate]
    HTTP[HTTP listener :80<br/>redirect to HTTPS]
    HTTPS[HTTPS listener :443]
    TG[Target group<br/>HTTP :80]
    EC2[EC2 / RHEL]
    N[Nginx]
    SPA[React build<br/>/usr/share/nginx/html]
    API[FastAPI / Uvicorn<br/>127.0.0.1:8000]

    B --> DNS --> ALB
    CERT -. attached to .-> HTTPS
    ALB --> HTTP
    HTTP -->|301 redirect| HTTPS
    HTTPS --> TG --> EC2 --> N
    N -->|/ and /assets/| SPA
    N -->|/api/| API
```

Deployment details:

- Route 53 records resolve the root and `www` hostnames to the ALB.
- The ALB uses an ACM certificate for HTTPS.
- HTTP requests are redirected to HTTPS.
- The target group forwards HTTP traffic to EC2 on port 80.
- Target health is checked using `/api/health`, expecting HTTP 200.
- Nginx serves the React production build.
- Nginx proxies `/api/` to Uvicorn on `127.0.0.1:8000`.
- Uvicorn is managed by the `docintel-api.service` systemd unit.

The ALB, ACM certificate, Route 53 records, target group, and security groups in the deployed environment were configured manually in the AWS Console. They are not all defined in the main Terraform directory.

## 3. Authenticated upload sequence

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API as FastAPI
    participant Auth as SQLite Auth Store
    participant S3 as Private S3 Bucket

    User->>Browser: Enter account credentials
    Browser->>API: POST /api/auth/login
    API->>Auth: Verify email and password hash
    Auth-->>API: User record
    API-->>Browser: Bearer token

    User->>Browser: Select a document
    Browser->>API: POST /api/uploads/presign
    Note over Browser,API: Authorization: Bearer token
    API->>API: Validate filename, content type and file size
    API->>S3: Generate presigned PUT URL
    API-->>Browser: Presigned URL and object key
    Browser->>S3: PUT document bytes
    S3-->>Browser: Upload response
    Note over S3: ObjectCreated event starts processing
```

The browser uploads the file bytes directly to S3. FastAPI authorizes the user and generates the presigned URL; it does not proxy the file upload.

## 4. Document-processing workflow

```mermaid
flowchart TD
    A[Browser uploads file] --> B[(Private S3 bucket)]
    B -->|ObjectCreated: uploads/| C[Upload Handler Lambda]
    C -->|StartExecution| D[AWS Step Functions STANDARD]
    D --> E[ValidateDocument]
    E --> F{Validation result}
    F -->|RECEIVED| G[ExtractText]
    F -->|DUPLICATE| H[DuplicateDocument<br/>Succeed]
    F -->|REJECTED| I[Write REJECTED record<br/>to DynamoDB]
    F -->|Other / exception| X[RouteFailure]
    G --> J[Text Extraction Lambda]
    J --> K{Extraction statusCode}
    K -->|200| L[ProcessMetadata]
    K -->|Other / exception| X
    L --> M[Metadata Processor Lambda]
    M --> N[(DynamoDB)]
    M --> O[Publish SNS notification]
    M --> P[ProcessingSucceeded]
    I --> Q[DocumentRejected<br/>Succeed]
    X --> R[Send execution payload to SQS]
    R --> S[ProcessingFailed]
    R --> T[FailureQueueUnavailable<br/>if SQS send fails]
```

### State machine details

The state machine is named `document-intelligence-processing` and uses the STANDARD workflow type.

States and responsibilities:

| State | Responsibility |
|---|---|
| `ValidateDocument` | Invokes the validator Lambda and stores the returned validation result. |
| `CheckValidation` | Routes `RECEIVED`, `DUPLICATE`, `REJECTED`, or unexpected outcomes. |
| `ExtractText` | Invokes the text-extraction Lambda. |
| `CheckExtraction` | Routes successful extraction to metadata processing. |
| `ProcessMetadata` | Invokes the metadata processor. |
| `ProcessingSucceeded` | Successful terminal state. |
| `DuplicateDocument` | Successful terminal path for a duplicate. |
| `RejectedDocument` | Performs the rejected-document terminal path after persistence. |
| `RouteFailure` | Sends the state input to the SQS processing queue. |
| `ProcessingFailed` | Fails the workflow after failure routing. |
| `FailureQueueUnavailable` | Fails the workflow if the failure message cannot be routed. |

Selected Lambda service exceptions use retry policies with exponential backoff. Catch paths route failures to `RouteFailure`.

**SQS is used for failure routing, not as the normal entry point to the workflow.** The processing queue has a redrive policy to the DLQ after three receives.

## 5. Lambda components

| Lambda | Trigger / caller | Responsibility | Runtime configuration |
|---|---|---|---|
| Upload handler | S3 object-created notification | Derives deterministic document ID and starts Step Functions. | Python 3.12, 256 MB, 30 seconds |
| Document validator | Step Functions | Validates S3 object and writes initial DynamoDB record. | Python 3.12, 256 MB, 30 seconds |
| Text extraction processor | Step Functions | Extracts text and returns extraction metadata. | Python 3.12, 256 MB, 60 seconds |
| Metadata processor | Step Functions | Updates DynamoDB and publishes SNS message. | Python 3.12, 256 MB, 30 seconds |

Lambda deployment artifacts are ZIP files referenced under the repository's `build/` directory. Each artifact must contain the handler and its dependencies in the layout expected by the Terraform resource.

## 6. Storage and messaging

### Amazon S3

- Private document storage.
- Public access block enabled.
- AES256 server-side encryption.
- 30-day lifecycle expiration.
- CORS supports PUT, GET, and HEAD from configured application origins.
- `ETag` is exposed to the browser.
- S3 event notification filters for the `uploads/` prefix.

### Amazon DynamoDB

Table: `DocumentIntelligenceDocuments`

| Setting | Value |
|---|---|
| Partition key | `user_id` (String) |
| Sort key | `document_id` (String) |
| Billing | PAY_PER_REQUEST |
| Encryption | Server-side encryption enabled |

The table stores document processing records and extracted metadata.

### Amazon SQS

| Queue | Purpose |
|---|---|
| `document-intelligence-processing` | Receives failure payloads routed from Step Functions. |
| `document-intelligence-dlq` | Receives messages after the configured redrive threshold. |

The processing queue has a 60-second visibility timeout, four-day message retention, and `maxReceiveCount` of 3. The DLQ retention is 14 days.

### Amazon SNS

Topic: `document-intelligence-notifications`.

The metadata processor publishes notification messages. Actual email or endpoint delivery requires a subscription and any required endpoint confirmation.

### SQLite

SQLite is used by the FastAPI application for:
- User accounts and password hashes.
- Revoked token IDs.
- Document-sharing records.

The database is host-local in the deployed configuration. It is separate from DynamoDB, which stores document-processing records.

## 7. File extraction behavior

| Format | Implementation | Limitation |
|---|---|---|
| TXT | UTF-8 decoding | UTF-8 BOM supported. |
| PDF | `pypdf` | Embedded text only; scanned PDF OCR is not implemented. |
| DOCX | `python-docx` | Extracts paragraphs and tables. |
| XLSX | `openpyxl` | Reads worksheet and cell content. |
| PNG/JPG/JPEG | Textract `DetectDocumentText` | Live verification depends on AWS Textract account access. |

Current limits:
- 5 MB maximum upload size.
- 50,000 characters maximum extracted text.
- Image OCR integration exists, but the tested AWS account returned `SubscriptionRequiredException`.
- The normal persisted processing statuses are `RECEIVED`, `EXTRACTED`, `NO_TEXT_FOUND`, `REJECTED`, and `DUPLICATE`.

## 8. API and authentication

The FastAPI API is implemented in `src/api/main.py`. The authentication and sharing store is implemented in `src/api/auth_store.py`.

The API uses HTTP Bearer tokens. Passwords are hashed with PBKDF2-HMAC-SHA256 using a random salt and 600,000 iterations. Tokens use HMAC-SHA256 signatures, expiry validation, and revocation records. The deployed token lifetime is 12 hours.

The API exposes:
- Registration, login, logout, and profile operations.
- Presigned upload creation.
- Document list and detail operations.
- Document share create/list/update/delete operations.
- Shared-with-me and shared-by-me listings.

The current API request models constrain share permissions to viewer.

## 9. Infrastructure as Code boundaries

### Main Terraform project

Directory: `infrastructure/terraform/`

Manages:
- S3 bucket and bucket configuration.
- DynamoDB document table.
- SQS processing queue and DLQ.
- SNS topic.
- Lambda execution role and logging permissions.
- Lambda functions and invoke permissions.
- S3 object-created notification.
- Step Functions execution role, IAM policy, and state machine.

### EC2 IAM bootstrap Terraform

Directory: `infrastructure/bootstrap/terraform/`

Manages existing inline IAM policies attached to the EC2 role. It has its own Terraform state. Import existing policies before planning or applying. The EC2 role cannot modify its own policies; an authorized IAM administrator must apply changes.

### Manually configured AWS resources

In the deployed environment:
- EC2 instance and attached security group.
- Application Load Balancer.
- ALB listeners and redirect.
- Target group and health check.
- ACM certificate and validation.
- Route 53 hosted zone and records.
- ALB security group.

These resources were configured in the AWS Console rather than the main Terraform project.

## 10. Security and operational boundaries

- S3 Block Public Access and server-side encryption are enabled.
- DynamoDB server-side encryption is enabled.
- Lambda and Step Functions use IAM roles.
- The API requires bearer tokens for protected routes.
- Authentication secrets, SQLite database files, and Terraform state must not be committed.
- The deployed SQLite database is host-local and needs backups.
- Restrict SSH to trusted administrator addresses.
- Prefer allowing EC2 web traffic only from the ALB security group.
- Use a protected remote Terraform backend for production.
- Configure CloudWatch alarms and SNS subscriptions for operational monitoring.

## 11. Known limitations

1. Live image OCR was not verified because the tested AWS account returned `SubscriptionRequiredException`.
2. Scanned PDF OCR is not implemented.
3. SNS publishing does not guarantee email delivery without a subscription.
4. SQLite user and sharing data is local to the EC2 host.
5. Current file and extracted text limits are 5 MB and 50,000 characters.
6. Public ALB, ACM, Route 53, target group, and security-group configuration is not fully represented in main Terraform.

## 12. Future improvements

- Complete Textract access and live OCR testing.
- Add scanned PDF OCR.
- Move user and sharing storage to a managed identity/database platform.
- Add SNS subscriptions and notification delivery monitoring.
- Add CloudWatch dashboards, alarms, and structured tracing.
- Move manually configured web infrastructure into Terraform.
- Add CI/CD for tests, frontend deployment, Lambda packaging, and infrastructure validation.
- Add automated backup and restore procedures.
