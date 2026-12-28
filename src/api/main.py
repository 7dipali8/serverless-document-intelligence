import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

import boto3
from botocore.exceptions import ClientError
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.encoders import jsonable_encoder
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

try:
    from .auth_store import AuthAndShareStore
except ImportError:
    from auth_store import AuthAndShareStore


AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
BUCKET_NAME = os.getenv(
    "DOCUMENTS_BUCKET",
    "document-intelligence-220147487202-8203c0cf",
)
TABLE_NAME = os.getenv("DOCUMENTS_TABLE", "DocumentIntelligenceDocuments")

MAX_FILE_SIZE = 5 * 1024 * 1024
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DOC_ID_REGEX = re.compile(r"^[a-fA-F0-9]{64}$")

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
    title="DocIntel Cloud API",
    version="1.1.0",
    description="Authenticated document upload, processing history, and sharing API.",
)

bearer_scheme = HTTPBearer(auto_error=False)
auth_store = AuthAndShareStore()

s3 = boto3.client("s3", region_name=AWS_REGION)
dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
documents_table = dynamodb.Table(TABLE_NAME)


def _derive_document_name(item: dict[str, Any] | None, document_id: str) -> str:
    if not item:
        return document_id
    if item.get("filename"):
        return str(item["filename"])
    obj_key = str(item.get("object_key") or "")
    base = obj_key.split("/")[-1] if obj_key else document_id
    return re.sub(r"^[a-fA-F0-9]{32}_", "", base)


def _validate_expiry(expires_at: str | None) -> str | None:
    if expires_at is None or expires_at == "":
        return None
    try:
        parsed = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail="Invalid expires_at timestamp format. Use ISO-8601.",
        ) from exc

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    if parsed <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Expiration timestamp must be in the future.",
        )
    return parsed.astimezone(timezone.utc).isoformat()


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = auth_store.verify_token(credentials.credentials)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)


class PresignRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=180)
    content_type: str
    file_size: int = Field(gt=0, le=MAX_FILE_SIZE)


class ShareCreateRequest(BaseModel):
    recipient_email: str = Field(min_length=3, max_length=254)
    permission: Literal["viewer"] = "viewer"
    expires_at: str | None = None


class ShareUpdateRequest(BaseModel):
    permission: Literal["viewer"] | None = None
    expires_at: str | None = None
    clear_expiry: bool = False


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "document-intelligence-api",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest):
    email = request.email.strip().lower()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(422, "Please provide a valid email address.")

    full_name = request.full_name.strip()
    if len(full_name) < 2:
        raise HTTPException(422, "Full name must be at least 2 characters.")

    try:
        user = auth_store.create_user(
            full_name=full_name,
            email=email,
            password=request.password,
        )
    except ValueError as exc:
        if str(exc) == "EMAIL_EXISTS":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            ) from exc
        raise HTTPException(400, "Could not create user account.") from exc

    return {
        "user": user,
        "message": "Account created successfully. You can now sign in.",
    }


@app.post("/api/auth/login")
def login(request: LoginRequest):
    existing_user = auth_store.get_user_by_email(request.email)

    if existing_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="You don't have an account yet. Please create an account first.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = auth_store.authenticate_user(request.email, request.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please try again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token, expires_in = auth_store.issue_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": expires_in,
        "user": user,
    }


@app.post("/api/auth/logout")
def logout(current_user: dict[str, Any] = Depends(get_current_user)):
    auth_store.revoke_token(current_user["jti"], current_user["exp"])
    return {"message": "Signed out successfully."}


@app.get("/api/auth/me")
def get_profile(current_user: dict[str, Any] = Depends(get_current_user)):
    return {
        "user_id": current_user["user_id"],
        "full_name": current_user["full_name"],
        "email": current_user["email"],
        "created_at": current_user["created_at"],
    }


@app.patch("/api/auth/me")
def update_profile(
    request: ProfileUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    clean_name = request.full_name.strip()
    if len(clean_name) < 2:
        raise HTTPException(422, "Full name must be at least 2 characters.")

    updated = auth_store.update_user_name(current_user["user_id"], clean_name)
    if updated is None:
        raise HTTPException(404, "User account not found.")
    return updated


@app.post("/api/uploads/presign")
def create_presigned_upload(
    request: PresignRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    user_id = current_user["user_id"]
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
def list_documents(current_user: dict[str, Any] = Depends(get_current_user)):
    user_id = current_user["user_id"]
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


def _get_owned_document(document_id: str, owner_user_id: str) -> dict[str, Any] | None:
    if not DOC_ID_REGEX.fullmatch(document_id):
        raise HTTPException(400, "Invalid document ID.")

    try:
        response = documents_table.get_item(
            Key={
                "user_id": owner_user_id,
                "document_id": document_id,
            }
        )
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")
        if code == "AccessDeniedException":
            raise HTTPException(
                503,
                "Document access is unavailable due to database permission restrictions.",
            )
        raise HTTPException(502, "Could not retrieve document.")

    return response.get("Item")


@app.get("/api/documents/{document_id}")
def get_document(
    document_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    user_id = current_user["user_id"]
    owned_item = _get_owned_document(document_id, user_id)

    if owned_item is not None:
        return jsonable_encoder({**owned_item, "access_role": "owner"})

    share = auth_store.get_active_share_for_recipient(document_id, user_id)
    if share is None:
        raise HTTPException(404, "Document not found.")

    shared_item = _get_owned_document(document_id, share["owner_user_id"])
    if shared_item is None:
        raise HTTPException(404, "Document not found.")

    return jsonable_encoder({
        **shared_item,
        "access_role": share["permission"],
        "shared_by": share["owner_email"],
    })


@app.post("/api/documents/{document_id}/shares", status_code=status.HTTP_201_CREATED)
def share_document(
    document_id: str,
    request: ShareCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    owner_item = _get_owned_document(document_id, current_user["user_id"])
    if owner_item is None:
        raise HTTPException(
            404,
            "Document not found or you do not have permission to share it.",
        )

    recipient_email = request.recipient_email.strip().lower()
    if not EMAIL_REGEX.match(recipient_email):
        raise HTTPException(422, "Please provide a valid recipient email address.")

    recipient = auth_store.get_user_by_email(recipient_email)
    if recipient is None:
        raise HTTPException(404, "No registered user found with that email address.")

    if recipient["user_id"] == current_user["user_id"]:
        raise HTTPException(400, "You cannot share a document with yourself.")

    expires_at = _validate_expiry(request.expires_at)

    share = auth_store.upsert_share(
        document_id=document_id,
        owner_user_id=current_user["user_id"],
        owner_email=current_user["email"],
        recipient_user_id=recipient["user_id"],
        recipient_email=recipient["email"],
        permission=request.permission,
        expires_at=expires_at,
        document_name=_derive_document_name(owner_item, document_id),
        content_type=owner_item.get("content_type"),
        document_status=owner_item.get("status"),
    )
    return share


@app.get("/api/documents/{document_id}/shares")
def list_document_shares(
    document_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    owner_item = _get_owned_document(document_id, current_user["user_id"])
    if owner_item is None:
        raise HTTPException(
            404,
            "Document not found or you do not have permission to view its shares.",
        )

    shares = auth_store.list_shares_for_document(document_id, current_user["user_id"])
    return {
        "document_id": document_id,
        "shares": shares,
    }


@app.patch("/api/documents/{document_id}/shares/{recipient_user_id}")
def update_document_share(
    document_id: str,
    recipient_user_id: str,
    request: ShareUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    owner_item = _get_owned_document(document_id, current_user["user_id"])
    if owner_item is None:
        raise HTTPException(
            404,
            "Document not found or you do not have permission to modify shares.",
        )

    if request.clear_expiry:
        updated = auth_store.update_share(
            document_id,
            current_user["user_id"],
            recipient_user_id,
            permission=request.permission,
            expires_at=None,
        )
    elif request.expires_at is not None:
        validated_exp = _validate_expiry(request.expires_at)
        updated = auth_store.update_share(
            document_id,
            current_user["user_id"],
            recipient_user_id,
            permission=request.permission,
            expires_at=validated_exp,
        )
    else:
        updated = auth_store.update_share(
            document_id,
            current_user["user_id"],
            recipient_user_id,
            permission=request.permission,
        )

    if updated is None:
        raise HTTPException(404, "Active share not found for that recipient.")
    return updated


@app.delete("/api/documents/{document_id}/shares/{recipient_user_id}")
def revoke_document_share(
    document_id: str,
    recipient_user_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    owner_item = _get_owned_document(document_id, current_user["user_id"])
    if owner_item is None:
        raise HTTPException(
            404,
            "Document not found or you do not have permission to revoke shares.",
        )

    revoked = auth_store.revoke_share(
        document_id,
        current_user["user_id"],
        recipient_user_id,
    )
    if not revoked:
        raise HTTPException(404, "Active share not found for that recipient.")
    return {"message": "Document access revoked."}


def _hydrate_share_items(shares: list[dict[str, Any]]) -> list[dict[str, Any]]:
    hydrated: list[dict[str, Any]] = []
    for share in shares:
        enriched = dict(share)
        try:
            res = documents_table.get_item(
                Key={
                    "user_id": share["owner_user_id"],
                    "document_id": share["document_id"],
                }
            )
            item = res.get("Item")
            if item:
                enriched["document_name"] = _derive_document_name(
                    item, share["document_id"]
                )
                enriched["content_type"] = item.get("content_type")
                enriched["document_status"] = item.get("status")
                enriched["file_size"] = item.get("file_size")
                enriched["extraction_method"] = item.get("extraction_method")
        except ClientError:
            pass
        hydrated.append(enriched)
    return jsonable_encoder(hydrated)


@app.get("/api/shares/with-me")
def get_shared_with_me(current_user: dict[str, Any] = Depends(get_current_user)):
    shares = auth_store.list_shared_with_me(current_user["user_id"])
    items = _hydrate_share_items(shares)
    return {"count": len(items), "shares": items}


@app.get("/api/shares/by-me")
def get_shared_by_me(current_user: dict[str, Any] = Depends(get_current_user)):
    shares = auth_store.list_shared_by_me(current_user["user_id"])
    items = _hydrate_share_items(shares)
    return {"count": len(items), "shares": items}
