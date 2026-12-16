import os
import json
import hashlib
import logging
from datetime import datetime, timezone
from urllib.parse import unquote_plus

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

s3 = boto3.client("s3")
dynamodb = boto3.resource("dynamodb")

TABLE_NAME = os.environ.get(
    "DOCUMENTS_TABLE",
    "DocumentIntelligenceDocuments"
)

MAX_FILE_SIZE = int(
    os.environ.get("MAX_FILE_SIZE_BYTES", 5 * 1024 * 1024)
)

table = dynamodb.Table(TABLE_NAME)

ALLOWED_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".pdf": "application/pdf",
    ".docx": (
        "application/vnd.openxmlformats-officedocument."
        "wordprocessingml.document"
    ),
    ".xlsx": (
        "application/vnd.openxmlformats-officedocument."
        "spreadsheetml.sheet"
    ),
    ".txt": "text/plain"
}


def validate_signature(extension, content):
    """Check the file header against its declared extension."""

    if extension == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")

    if extension in (".jpg", ".jpeg"):
        return content.startswith(b"\xff\xd8\xff")

    if extension == ".pdf":
        return content.startswith(b"%PDF-")

    if extension in (".docx", ".xlsx"):
        return content.startswith(b"PK\x03\x04")

    if extension == ".txt":
        if b"\x00" in content:
            return False

        try:
            content.decode("utf-8-sig")
            return True
        except UnicodeDecodeError:
            return False

    return False


def validate_document(bucket, key):
    """Validate document path, format, content type and size."""

    if not isinstance(key, str):
        return False, "Invalid upload path"

    parts = key.split("/")

    if len(parts) != 3 or parts[0] != "uploads":
        return False, "Invalid upload path"

    user_id = parts[1]
    filename = parts[2]

    if not user_id or not filename:
        return False, "Missing user ID or filename"

    extension = os.path.splitext(filename)[1].lower()

    if extension not in ALLOWED_TYPES:
        return False, "Unsupported file extension"

    response = s3.head_object(
        Bucket=bucket,
        Key=key
    )

    file_size = response["ContentLength"]
    content_type = response.get("ContentType", "")

    if file_size <= 0:
        return False, "Empty document"

    if file_size > MAX_FILE_SIZE:
        return False, "Document exceeds maximum allowed size"

    if content_type != ALLOWED_TYPES[extension]:
        return False, "File content type does not match extension"

    # Read the first 4096 bytes for format validation.
    signature_response = s3.get_object(
        Bucket=bucket,
        Key=key,
        Range="bytes=0-4095"
    )

    body = signature_response["Body"]

    try:
        file_header = body.read(4096)
    finally:
        body.close()

    if not validate_signature(extension, file_header):
        return False, "File signature does not match extension"

    return True, {
        "user_id": user_id,
        "file_size": file_size,
        "content_type": content_type,
        "etag": response.get("ETag", "").strip('"')
    }


def process_record(record):
    """Process one S3 object-created event."""

    bucket = record["s3"]["bucket"]["name"]
    key = unquote_plus(record["s3"]["object"]["key"])

    if not record.get("eventName", "").startswith("ObjectCreated:"):
        logger.info("Ignoring event: %s", record.get("eventName"))
        return {"status": "IGNORED", "key": key}

    is_valid, result = validate_document(bucket, key)

    if not is_valid:
        logger.warning("Document rejected: %s - %s", key, result)
        return {
            "status": "REJECTED",
            "key": key,
            "reason": result
        }

    user_id = result["user_id"]

    document_id = hashlib.sha256(
        f"{bucket}/{key}/{result['etag']}".encode()
    ).hexdigest()

    item = {
        "user_id": user_id,
        "document_id": document_id,
        "bucket": bucket,
        "object_key": key,
        "file_size": result["file_size"],
        "content_type": result["content_type"],
        "etag": result["etag"],
        "status": "RECEIVED",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    try:
        table.put_item(
            Item=item,
            ConditionExpression=(
                "attribute_not_exists(user_id) "
                "AND attribute_not_exists(document_id)"
            )
        )

        logger.info("Document registered: %s", document_id)

        return {
            "status": "RECEIVED",
            "document_id": document_id,
            "user_id": user_id
        }

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return {
                "status": "DUPLICATE",
                "document_id": document_id
            }

        logger.exception("DynamoDB operation failed")
        raise


def process_workflow_input(event):
    """Validate and register a normalized Step Functions input."""

    required = ("bucket", "object_key", "user_id", "document_id")
    missing = [field for field in required if not event.get(field)]

    if missing:
        raise ValueError("Missing workflow fields: " + ", ".join(missing))

    bucket = event["bucket"]
    key = event["object_key"]
    user_id = event["user_id"]
    document_id = event["document_id"]

    valid, result = validate_document(bucket, key)

    if not valid:
        return {
            "status": "REJECTED",
            "document_id": document_id,
            "user_id": user_id,
            "reason": result
        }

    if result["user_id"] != user_id:
        raise ValueError("Workflow user ID does not match upload path")

    expected_id = hashlib.sha256(
        f"{bucket}/{key}/{result['etag']}".encode()
    ).hexdigest()

    if document_id != expected_id:
        raise ValueError("Document ID does not match uploaded object")

    supplied_etag = event.get("etag")

    if supplied_etag and supplied_etag.strip('"') != result["etag"]:
        raise ValueError("Workflow ETag does not match uploaded object")

    item = {
        "user_id": user_id,
        "document_id": document_id,
        "bucket": bucket,
        "object_key": key,
        "file_size": result["file_size"],
        "content_type": result["content_type"],
        "etag": result["etag"],
        "status": "RECEIVED",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    try:
        table.put_item(
            Item=item,
            ConditionExpression=(
                "attribute_not_exists(user_id) "
                "AND attribute_not_exists(document_id)"
            )
        )

        return {
            "status": "RECEIVED",
            "document_id": document_id,
            "user_id": user_id,
            "bucket": bucket,
            "object_key": key,
            "file_size": result["file_size"],
            "content_type": result["content_type"],
            "etag": result["etag"]
        }

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return {
                "status": "DUPLICATE",
                "document_id": document_id,
                "user_id": user_id
            }

        raise


def lambda_handler(event, context):
    """AWS Lambda entry point."""

    logger.info("Document validation started")

    if "Records" not in event:
        result = process_workflow_input(event)
        return {"statusCode": 200, "result": result}

    records = event["Records"]

    if not records:
        raise ValueError("No S3 event records received")

    results = [
        process_record(record)
        for record in records
    ]

    logger.info(
        "Document validation completed: %s",
        json.dumps(results)
    )

    return {
        "statusCode": 200,
        "results": results
    }
