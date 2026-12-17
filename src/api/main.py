import os
import re
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.encoders import jsonable_encoder
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel, Field


AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
BUCKET_NAME = os.getenv(
    "DOCUMENTS_BUCKET",
    "document-intelligence-220147487202-8203c0cf",
)
TABLE_NAME = os.getenv("DOCUMENTS_TABLE", "DocumentIntelligenceDocuments")
DEMO_USER_ID = os.getenv("DEMO_USER_ID", "demo-user")

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".txt": "text/plain",
}

app = FastAPI(
    title="Serverless Document Intelligence API",
    version="1.0.0",
    description="Secure API for document uploads and processing history.",
)

security = HTTPBasic()

s3 = boto3.client("s3", region_name=AWS_REGION)
dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
documents_table = dynamodb.Table(TABLE_NAME)


def authenticate(
    credentials: HTTPBasicCredentials = Depends(security),
) -> str:
    expected_username = os.getenv("API_USERNAME")
    expected_password = os.getenv("API_PASSWORD")

    if not expected_username or not expected_password:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="API authentication is not configured.",
        )

    username_ok = secrets.compare_digest(
        credentials.username, expected_username
    )
    password_ok = secrets.compare_digest(
        credentials.password, expected_password
    )

    if not (username_ok and password_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials.",
            headers={"WWW-Authenticate": "Basic"},
        )

    return DEMO_USER_ID


class PresignRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=180)
    content_type: str
    file_size: int = Field(gt=0, le=MAX_FILE_SIZE)


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "document-intelligence-api",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/uploads/presign")
def create_presigned_upload(
    request: PresignRequest,
    user_id: str = Depends(authenticate),
):
    original_name = Path(request.filename).name

    if original_name != request.filename or original_name in {".", ".."}:
        raise HTTPException(400, "Invalid filename.")

    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_TYPES:
        raise HTTPException(400, "Unsupported file extension.")

    expected_type = ALLOWED_TYPES[extension]

    if request.content_type != expected_type:
        raise HTTPException(400, "File content type does not match its extension.")

    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", original_name)
    object_key = f"uploads/{user_id}/{uuid.uuid4().hex}_{safe_name}"

    try:
        upload_url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": BUCKET_NAME,
                "Key": object_key,
                "ContentType": expected_type,
            },
            ExpiresIn=300,
            HttpMethod="PUT",
        )
    except ClientError:
        raise HTTPException(502, "Could not create upload authorization.")

    return {
        "upload_url": upload_url,
        "object_key": object_key,
        "method": "PUT",
        "content_type": expected_type,
        "expires_in": 300,
        "message": "Upload the file to the returned URL using the specified Content-Type.",
    }


@app.get("/api/documents")
def list_documents(user_id: str = Depends(authenticate)):
    try:
        response = documents_table.query(
            KeyConditionExpression="#uid = :uid",
            ExpressionAttributeNames={"#uid": "user_id"},
            ExpressionAttributeValues={":uid": user_id},
            ScanIndexForward=False,
            Limit=50,
        )
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")

        if code == "AccessDeniedException":
            raise HTTPException(
                503,
                "Document history is unavailable: EC2 IAM role needs dynamodb:Query permission.",
            )

        raise HTTPException(502, "Could not retrieve document history.")

    return jsonable_encoder({
        "count": len(response.get("Items", [])),
        "documents": response.get("Items", []),
    })


@app.get("/api/documents/{document_id}")
def get_document(
    document_id: str,
    user_id: str = Depends(authenticate),
):
    if not re.fullmatch(r"[a-fA-F0-9]{64}", document_id):
        raise HTTPException(400, "Invalid document ID.")

    try:
        response = documents_table.get_item(
            Key={
                "user_id": user_id,
                "document_id": document_id,
            }
        )
    except ClientError:
        raise HTTPException(502, "Could not retrieve document.")

    item: Any = response.get("Item")

    if not item:
        raise HTTPException(404, "Document not found.")

    return jsonable_encoder(item)
