import os
import json
import hashlib
import logging
from urllib.parse import unquote_plus

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

stepfunctions = boto3.client("stepfunctions")


def process_record(record):
    """Start a Step Functions execution for one S3 upload event."""

    event_name = record.get("eventName", "")

    if not event_name.startswith("ObjectCreated:"):
        return {"status": "IGNORED", "event_name": event_name}

    try:
        bucket = record["s3"]["bucket"]["name"]
        key = unquote_plus(record["s3"]["object"]["key"])
    except (KeyError, TypeError) as error:
        raise ValueError("Invalid S3 event record") from error

    parts = key.split("/")

    if len(parts) != 3 or parts[0] != "uploads":
        return {
            "status": "REJECTED",
            "bucket": bucket,
            "object_key": key,
            "reason": "Invalid upload path"
        }

    user_id = parts[1]
    filename = parts[2]

    if not user_id or not filename:
        return {
            "status": "REJECTED",
            "bucket": bucket,
            "object_key": key,
            "reason": "Missing user ID or filename"
        }

    etag = record["s3"]["object"].get("eTag", "").strip('"')

    document_id = hashlib.sha256(
        f"{bucket}/{key}/{etag}".encode("utf-8")
    ).hexdigest()

    execution_name = f"doc-{document_id}"

    state_machine_arn = os.environ.get("STATE_MACHINE_ARN")

    if not state_machine_arn:
        raise ValueError("STATE_MACHINE_ARN environment variable is required")

    workflow_input = {
        "bucket": bucket,
        "object_key": key,
        "user_id": user_id,
        "document_id": document_id,
        "etag": etag
    }

    try:
        response = stepfunctions.start_execution(
            stateMachineArn=state_machine_arn,
            name=execution_name,
            input=json.dumps(workflow_input)
        )

        logger.info(
            "Workflow started for document %s",
            document_id
        )

        return {
            "status": "STARTED",
            "document_id": document_id,
            "user_id": user_id,
            "execution_arn": response["executionArn"]
        }

    except ClientError as error:
        error_code = error.response["Error"]["Code"]

        if error_code == "ExecutionAlreadyExists":
            logger.info(
                "Duplicate workflow execution ignored: %s",
                execution_name
            )

            return {
                "status": "DUPLICATE",
                "document_id": document_id,
                "user_id": user_id
            }

        logger.exception("Unable to start Step Functions execution")
        raise


def lambda_handler(event, context):
    """AWS Lambda entry point for S3 upload events."""

    logger.info("Document intake started")

    records = event.get("Records", [])

    if not records:
        raise ValueError("No S3 event records received")

    results = [
        process_record(record)
        for record in records
    ]

    logger.info("Document intake completed: %s", json.dumps(results))

    return {
        "statusCode": 200,
        "results": results
    }
