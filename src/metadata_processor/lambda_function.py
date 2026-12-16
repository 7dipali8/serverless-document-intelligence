import os
import json
import logging
from datetime import datetime, timezone
from decimal import Decimal

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

dynamodb = boto3.resource("dynamodb")
sns = boto3.client("sns")

TABLE_NAME = os.environ.get(
    "DOCUMENTS_TABLE",
    "DocumentIntelligenceDocuments"
)

table = dynamodb.Table(TABLE_NAME)


def _validate_event(event):
    if not isinstance(event, dict):
        raise ValueError("Event must be a JSON object.")

    required = (
        "user_id", "document_id", "bucket", "object_key", "extraction"
    )

    missing = [
        field for field in required
        if field not in event or event[field] is None
    ]

    if missing:
        raise ValueError(
            "Missing required fields: " + ", ".join(missing)
        )

    for field in ("user_id", "document_id", "bucket", "object_key"):
        if not isinstance(event[field], str) or not event[field].strip():
            raise ValueError(f"{field} must be a non-empty string.")

    extraction = event["extraction"]

    if not isinstance(extraction, dict):
        raise ValueError("extraction must be a JSON object.")

    status = extraction.get("status")

    if status not in ("EXTRACTED", "NO_TEXT_FOUND"):
        raise ValueError("Unsupported extraction status.")

    extracted_text = extraction.get("extracted_text")
    lines = extraction.get("lines")
    line_count = extraction.get("line_count")

    if not isinstance(extracted_text, str):
        raise ValueError("extracted_text must be a string.")

    if not isinstance(lines, list):
        raise ValueError("lines must be a list.")

    if (
        not isinstance(line_count, int)
        or isinstance(line_count, bool)
        or line_count < 0
        or line_count != len(lines)
    ):
        raise ValueError("line_count does not match the lines list.")

    extraction_method = extraction.get("extraction_method", "UNKNOWN")

    if (
        not isinstance(extraction_method, str)
        or not extraction_method.strip()
    ):
        raise ValueError("extraction_method must be a non-empty string.")

    truncated = extraction.get("truncated", False)

    if not isinstance(truncated, bool):
        raise ValueError("truncated must be a boolean.")

    average_confidence = extraction.get("average_confidence")
    has_confidence = average_confidence is not None

    if has_confidence and (
        not isinstance(average_confidence, (int, float))
        or isinstance(average_confidence, bool)
        or not 0 <= average_confidence <= 100
    ):
        raise ValueError(
            "average_confidence must be between 0 and 100."
        )

    normalized_lines = []

    for line in lines:
        if not isinstance(line, dict):
            raise ValueError("Each line must be a JSON object.")

        text = line.get("text")

        if not isinstance(text, str):
            raise ValueError("Each line must contain text.")

        normalized_line = {"text": text}
        confidence = line.get("confidence")

        if confidence is not None:
            if (
                not isinstance(confidence, (int, float))
                or isinstance(confidence, bool)
                or not 0 <= confidence <= 100
            ):
                raise ValueError(
                    "Line confidence must be between 0 and 100."
                )

            normalized_line["confidence"] = Decimal(str(confidence))

        elif has_confidence:
            raise ValueError("OCR lines must contain confidence scores.")

        normalized_lines.append(normalized_line)

    if has_confidence and not all(
        "confidence" in line for line in normalized_lines
    ):
        raise ValueError("OCR confidence data is incomplete.")

    data = {
        "user_id": event["user_id"],
        "document_id": event["document_id"],
        "bucket": event["bucket"],
        "object_key": event["object_key"],
        "status": status,
        "extracted_text": extracted_text,
        "lines": normalized_lines,
        "line_count": line_count,
        "extraction_method": extraction_method,
        "truncated": truncated,
    }

    if has_confidence:
        data["average_confidence"] = Decimal(str(average_confidence))

    return data


def process_result(event):
    data = _validate_event(event)

    topic_arn = os.environ.get("NOTIFICATIONS_TOPIC_ARN")

    if not topic_arn:
        raise ValueError(
            "NOTIFICATIONS_TOPIC_ARN environment variable is required."
        )

    processed_at = datetime.now(timezone.utc).isoformat()

    update_fields = {
        "status": data["status"],
        "extracted_text": data["extracted_text"],
        "lines": data["lines"],
        "line_count": data["line_count"],
        "extraction_method": data["extraction_method"],
        "truncated": data["truncated"],
        "processed_at": processed_at,
        "notification_status": "PENDING",
    }

    if "average_confidence" in data:
        update_fields["average_confidence"] = data["average_confidence"]

    expression_names = {
        "#user_id": "user_id",
        "#document_id": "document_id",
    }
    expression_values = {}
    assignments = []

    for index, (attribute, value) in enumerate(update_fields.items()):
        name_token = f"#field{index}"
        value_token = f":{attribute}"

        expression_names[name_token] = attribute
        expression_values[value_token] = value
        assignments.append(f"{name_token} = {value_token}")

    table.update_item(
        Key={
            "user_id": data["user_id"],
            "document_id": data["document_id"],
        },
        UpdateExpression="SET " + ", ".join(assignments),
        ConditionExpression=(
            "attribute_exists(#user_id) "
            "AND attribute_exists(#document_id)"
        ),
        ExpressionAttributeNames=expression_names,
        ExpressionAttributeValues=expression_values,
    )

    logger.info(
        "Document results saved: document_id=%s method=%s status=%s",
        data["document_id"],
        data["extraction_method"],
        data["status"],
    )

    notification = {
        "event_type": "DOCUMENT_PROCESSED",
        "user_id": data["user_id"],
        "document_id": data["document_id"],
        "status": data["status"],
        "line_count": data["line_count"],
        "extraction_method": data["extraction_method"],
        "truncated": data["truncated"],
        "processed_at": processed_at,
    }

    if "average_confidence" in data:
        notification["average_confidence"] = float(
            data["average_confidence"]
        )

    sns.publish(
        TopicArn=topic_arn,
        Subject="Document processing completed",
        Message=json.dumps(notification),
    )

    table.update_item(
        Key={
            "user_id": data["user_id"],
            "document_id": data["document_id"],
        },
        UpdateExpression="SET notification_status = :published",
        ConditionExpression=(
            "attribute_exists(#user_id) "
            "AND attribute_exists(#document_id)"
        ),
        ExpressionAttributeNames={
            "#user_id": "user_id",
            "#document_id": "document_id",
        },
        ExpressionAttributeValues={
            ":published": "PUBLISHED",
        },
    )

    logger.info(
        "Completion notification published: document_id=%s",
        data["document_id"],
    )

    result = {
        "status": data["status"],
        "user_id": data["user_id"],
        "document_id": data["document_id"],
        "line_count": data["line_count"],
        "extraction_method": data["extraction_method"],
        "truncated": data["truncated"],
        "notification_status": "PUBLISHED",
    }

    if "average_confidence" in data:
        result["average_confidence"] = float(
            data["average_confidence"]
        )

    return result


def lambda_handler(event, context):
    return process_result(event)
