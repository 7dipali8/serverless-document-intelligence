import logging
from io import BytesIO

import boto3
from botocore.exceptions import ClientError
from pypdf import PdfReader
from docx import Document
from openpyxl import load_workbook

logger = logging.getLogger()
logger.setLevel(logging.INFO)

s3 = boto3.client("s3")
textract = boto3.client("textract")

MAX_DOCUMENT_SIZE = 5 * 1024 * 1024
MAX_EXTRACTED_CHARS = 50000

CONTENT_TYPES = {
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
    ".txt": "text/plain",
}


def _read_s3_document(bucket, key):
    """Read the complete validated document from S3."""

    response = s3.get_object(Bucket=bucket, Key=key)
    body = response["Body"]

    try:
        return body.read()
    finally:
        body.close()


def _build_result(text, method, confidence_lines=None):
    """Build a bounded and consistent extraction response."""

    was_truncated = len(text) > MAX_EXTRACTED_CHARS
    text = text[:MAX_EXTRACTED_CHARS]

    lines = [
        {"text": line}
        for line in text.splitlines()
        if line.strip()
    ]

    result = {
        "extracted_text": text,
        "lines": lines,
        "line_count": len(lines),
        "extraction_method": method,
        "truncated": was_truncated,
    }

    if confidence_lines is not None:
        result["lines"] = confidence_lines[:len(lines)]
        result["line_count"] = len(result["lines"])
        result["average_confidence"] = (
            round(
                sum(line["confidence"] for line in result["lines"])
                / len(result["lines"]),
                2,
            )
            if result["lines"] else 0
        )

    return result


def _extract_with_textract(bucket, key):
    """Extract image text and OCR confidence using Amazon Textract."""

    response = textract.detect_document_text(
        Document={
            "S3Object": {
                "Bucket": bucket,
                "Name": key,
            }
        }
    )

    lines = []

    for block in response.get("Blocks", []):
        if block.get("BlockType") == "LINE" and block.get("Text"):
            lines.append({
                "text": block["Text"],
                "confidence": round(
                    block.get("Confidence", 0), 2
                ),
            })

    text = "\n".join(line["text"] for line in lines)

    return _build_result(
        text,
        "TEXTRACT",
        confidence_lines=lines,
    )


def _extract_pdf(data):
    """Extract embedded text from a PDF."""

    reader = PdfReader(BytesIO(data))

    if reader.is_encrypted:
        raise ValueError("Encrypted PDF documents are not supported.")

    pages = []

    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            pages.append(page_text)

    return _build_result("\n".join(pages), "PYPDF")


def _extract_docx(data):
    """Extract paragraphs and table content from a DOCX file."""

    document = Document(BytesIO(data))
    content = []

    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            content.append(paragraph.text)

    for table in document.tables:
        for row in table.rows:
            values = [
                cell.text.strip()
                for cell in row.cells
                if cell.text.strip()
            ]
            if values:
                content.append(" | ".join(values))

    return _build_result("\n".join(content), "PYTHON_DOCX")


def _extract_xlsx(data):
    """Extract cell values from an XLSX workbook."""

    workbook = load_workbook(
        BytesIO(data),
        read_only=True,
        data_only=True,
    )

    content = []

    try:
        for sheet in workbook.worksheets:
            content.append(f"Sheet: {sheet.title}")

            for row in sheet.iter_rows(values_only=True):
                values = [
                    str(value)
                    for value in row
                    if value is not None
                ]

                if values:
                    content.append(" | ".join(values))
    finally:
        workbook.close()

    return _build_result("\n".join(content), "OPENPYXL")


def _extract_txt(data):
    """Extract UTF-8 text."""

    if b"\x00" in data:
        raise ValueError("TXT document contains invalid binary data.")

    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise ValueError("TXT document must use UTF-8 encoding.") from error

    return _build_result(text, "UTF8")


def extract_text(bucket, key, user_id):
    """Validate and extract text according to the document format."""

    if not all(
        isinstance(value, str) and value.strip()
        for value in (bucket, key, user_id)
    ):
        raise ValueError("Bucket, object key, and user ID are required.")

    parts = key.split("/")

    if (
        len(parts) != 3
        or parts[0] != "uploads"
        or parts[1] != user_id
        or not parts[2]
    ):
        raise ValueError("Invalid document upload path.")

    import os

    extension = os.path.splitext(parts[2])[1].lower()

    if extension not in CONTENT_TYPES:
        raise ValueError("Unsupported document extension.")

    metadata = s3.head_object(Bucket=bucket, Key=key)

    file_size = metadata.get("ContentLength", 0)
    content_type = metadata.get("ContentType", "")

    if file_size <= 0:
        raise ValueError("Document is empty.")

    if file_size > MAX_DOCUMENT_SIZE:
        raise ValueError("Document exceeds the 5 MB size limit.")

    if content_type != CONTENT_TYPES[extension]:
        raise ValueError("File content type does not match extension.")

    if extension in (".png", ".jpg", ".jpeg"):
        return _extract_with_textract(bucket, key)

    data = _read_s3_document(bucket, key)

    if extension == ".pdf":
        return _extract_pdf(data)

    if extension == ".docx":
        return _extract_docx(data)

    if extension == ".xlsx":
        return _extract_xlsx(data)

    if extension == ".txt":
        return _extract_txt(data)

    raise ValueError("Unsupported document format.")


def lambda_handler(event, context):
    try:
        if not isinstance(event, dict):
            raise ValueError("Event must be a JSON object.")

        bucket = event.get("bucket")
        key = event.get("object_key")
        document_id = event.get("document_id")
        user_id = event.get("user_id")

        if not all(
            isinstance(value, str) and value.strip()
            for value in (bucket, key, document_id, user_id)
        ):
            raise ValueError(
                "bucket, object_key, document_id, and user_id are required."
            )

        result = extract_text(bucket, key, user_id)

        status = (
            "EXTRACTED"
            if result["line_count"] > 0
            else "NO_TEXT_FOUND"
        )

        logger.info(
            "Extraction completed: document_id=%s method=%s status=%s",
            document_id,
            result["extraction_method"],
            status,
        )

        return {
            "statusCode": 200,
            "body": {
                "status": status,
                "document_id": document_id,
                "user_id": user_id,
                **result,
            },
        }

    except (KeyError, TypeError, ValueError) as error:
        logger.warning("Invalid extraction request: %s", error)

        return {
            "statusCode": 400,
            "body": {
                "status": "FAILED",
                "error": str(error),
            },
        }

    except ClientError:
        logger.exception("AWS service error during text extraction")
        raise

    except Exception:
        logger.exception("Unexpected text extraction error")
        raise
