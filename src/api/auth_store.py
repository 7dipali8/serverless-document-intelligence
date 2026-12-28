import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


PBKDF2_ITERATIONS = 600_000
TOKEN_TTL_SECONDS = int(os.getenv("AUTH_TOKEN_TTL_SECONDS", 60 * 60 * 12))
_UNSET = object()

DEFAULT_DB_PATH = str(Path(__file__).resolve().parent / "data" / "docintel.db")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def hash_password(password: str) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return (
        f"pbkdf2_sha256${PBKDF2_ITERATIONS}$"
        f"{_b64url_encode(salt)}${_b64url_encode(derived)}"
    )


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        algorithm, iter_str, salt_b64, digest_b64 = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        salt = _b64url_decode(salt_b64)
        expected_digest = _b64url_decode(digest_b64)
    except (ValueError, TypeError):
        return False

    candidate = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )
    return secrets.compare_digest(candidate, expected_digest)


def _load_or_create_secret(db_path: str) -> str:
    env_secret = os.getenv("AUTH_SECRET_KEY") or os.getenv("JWT_SECRET")
    if env_secret:
        return env_secret

    db_file = Path(db_path)
    db_file.parent.mkdir(parents=True, exist_ok=True)
    secret_file = db_file.with_suffix(".secret")

    if secret_file.exists():
        content = secret_file.read_text(encoding="utf-8").strip()
        if content:
            return content

    generated = secrets.token_urlsafe(48)
    secret_file.write_text(generated, encoding="utf-8")
    try:
        os.chmod(secret_file, 0o600)
    except OSError:
        pass
    return generated


class AuthAndShareStore:
    """SQLite-backed store for registered user accounts and document shares."""

    def __init__(self, db_path: str | None = None):
        self.db_path = db_path or os.getenv("AUTH_DB_PATH", DEFAULT_DB_PATH)
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._secret_key = _load_or_create_secret(self.db_path)
        self.init_schema()

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(self.db_path, timeout=15.0)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA foreign_keys = ON;")
            conn.execute("PRAGMA journal_mode = WAL;")
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    user_id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    jti TEXT PRIMARY KEY,
                    expires_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS document_shares (
                    share_id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    owner_user_id TEXT NOT NULL,
                    owner_email TEXT NOT NULL,
                    recipient_user_id TEXT NOT NULL,
                    recipient_email TEXT NOT NULL,
                    permission TEXT NOT NULL CHECK(permission IN ('viewer', 'editor')),
                    expires_at TEXT NULL,
                    revoked_at TEXT NULL,
                    document_name TEXT NULL,
                    content_type TEXT NULL,
                    document_status TEXT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE(document_id, recipient_user_id),
                    FOREIGN KEY(owner_user_id) REFERENCES users(user_id),
                    FOREIGN KEY(recipient_user_id) REFERENCES users(user_id)
                );

                CREATE INDEX IF NOT EXISTS idx_shares_recipient
                    ON document_shares(recipient_user_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_shares_owner
                    ON document_shares(owner_user_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_shares_document
                    ON document_shares(document_id);
                """
            )
            conn.execute(
                "UPDATE document_shares SET permission = 'viewer' WHERE permission = 'editor'"
            )

    @staticmethod
    def _public_user(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "user_id": row["user_id"],
            "full_name": row["full_name"],
            "email": row["email"],
            "created_at": row["created_at"],
        }

    def create_user(self, full_name: str, email: str, password: str) -> dict[str, Any]:
        normalized_email = email.strip().lower()
        clean_name = full_name.strip()
        # No '/' allowed so user_id fits existing S3 uploads/{user_id}/{file} convention
        user_id = f"usr_{uuid.uuid4().hex}"
        now = datetime.now(timezone.utc).isoformat()
        pw_hash = hash_password(password)

        with self._connect() as conn:
            existing = conn.execute(
                "SELECT user_id FROM users WHERE email = ?",
                (normalized_email,),
            ).fetchone()
            if existing is not None:
                raise ValueError("EMAIL_EXISTS")

            conn.execute(
                """
                INSERT INTO users (user_id, full_name, email, password_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, clean_name, normalized_email, pw_hash, now, now),
            )
            row = conn.execute(
                "SELECT user_id, full_name, email, created_at FROM users WHERE user_id = ?",
                (user_id,),
            ).fetchone()

        return self._public_user(row)

    def authenticate_user(self, email: str, password: str) -> dict[str, Any] | None:
        normalized_email = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT user_id, full_name, email, password_hash, created_at
                FROM users WHERE email = ?
                """,
                (normalized_email,),
            ).fetchone()

        if row is None:
            return None
        if not verify_password(password, row["password_hash"]):
            return None
        return self._public_user(row)

    def get_user_by_id(self, user_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT user_id, full_name, email, created_at FROM users WHERE user_id = ?",
                (user_id,),
            ).fetchone()
        return self._public_user(row) if row is not None else None

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        normalized_email = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT user_id, full_name, email, created_at FROM users WHERE email = ?",
                (normalized_email,),
            ).fetchone()
        return self._public_user(row) if row is not None else None

    def update_user_name(self, user_id: str, full_name: str) -> dict[str, Any] | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                "UPDATE users SET full_name = ?, updated_at = ? WHERE user_id = ?",
                (full_name.strip(), now, user_id),
            )
            row = conn.execute(
                "SELECT user_id, full_name, email, created_at FROM users WHERE user_id = ?",
                (user_id,),
            ).fetchone()
        return self._public_user(row) if row is not None else None

    def issue_token(self, user: dict[str, Any]) -> tuple[str, int]:
        now = int(time.time())
        exp = now + TOKEN_TTL_SECONDS
        header = {"alg": "HS256", "typ": "JWT"}
        payload = {
            "sub": user["user_id"],
            "email": user["email"],
            "iat": now,
            "exp": exp,
            "jti": uuid.uuid4().hex,
        }
        signing_input = (
            f"{_b64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
            f"{_b64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
        )
        sig = hmac.new(
            self._secret_key.encode("utf-8"),
            signing_input.encode("ascii"),
            hashlib.sha256,
        ).digest()
        return f"{signing_input}.{_b64url_encode(sig)}", TOKEN_TTL_SECONDS

    def verify_token(self, token: str) -> dict[str, Any] | None:
        if not isinstance(token, str) or len(token) > 8192:
            return None

        try:
            header_b64, payload_b64, sig_b64 = token.split(".")
            signing_input = f"{header_b64}.{payload_b64}"

            expected_sig = hmac.new(
                self._secret_key.encode("utf-8"),
                signing_input.encode("ascii"),
                hashlib.sha256,
            ).digest()
            supplied_sig = _b64url_decode(sig_b64)

            if not hmac.compare_digest(expected_sig, supplied_sig):
                return None

            header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
            payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        except (ValueError, TypeError, UnicodeError, json.JSONDecodeError):
            return None
        except Exception:
            return None

        if not isinstance(header, dict):
            return None
        if header.get("alg") != "HS256" or header.get("typ") != "JWT":
            return None

        if not isinstance(payload, dict):
            return None

        now = int(time.time())
        issued_at = payload.get("iat")
        expires_at = payload.get("exp")
        jti = payload.get("jti")
        user_id = payload.get("sub")
        email = payload.get("email")

        if type(issued_at) is not int or type(expires_at) is not int:
            return None
        if issued_at > now + 60 or expires_at <= now:
            return None
        if expires_at <= issued_at:
            return None
        if expires_at - issued_at > TOKEN_TTL_SECONDS:
            return None
        if not isinstance(jti, str) or not jti or len(jti) > 128:
            return None
        if not isinstance(user_id, str) or not user_id or len(user_id) > 128:
            return None
        if not isinstance(email, str) or not email or len(email) > 254:
            return None

        with self._connect() as conn:
            conn.execute("DELETE FROM revoked_tokens WHERE expires_at <= ?", (now,))
            revoked = conn.execute(
                "SELECT jti FROM revoked_tokens WHERE jti = ?",
                (jti,),
            ).fetchone()
            if revoked is not None:
                return None

        user = self.get_user_by_id(user_id)
        if user is None or user["email"] != email:
            return None

        return {**user, "jti": jti, "exp": expires_at}

    def revoke_token(self, jti: str, expires_at: int) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
                (jti, expires_at),
            )

    @staticmethod
    def _is_share_active(row: sqlite3.Row) -> bool:
        if row["revoked_at"] is not None:
            return False
        expires_at = row["expires_at"]
        if expires_at:
            try:
                exp_dt = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
                if exp_dt.tzinfo is None:
                    exp_dt = exp_dt.replace(tzinfo=timezone.utc)
                if exp_dt <= datetime.now(timezone.utc):
                    return False
            except ValueError:
                return False
        return True

    @staticmethod
    def _serialize_share(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "share_id": row["share_id"],
            "document_id": row["document_id"],
            "owner_user_id": row["owner_user_id"],
            "owner_email": row["owner_email"],
            "recipient_user_id": row["recipient_user_id"],
            "recipient_email": row["recipient_email"],
            "permission": row["permission"],
            "expires_at": row["expires_at"],
            "revoked_at": row["revoked_at"],
            "document_name": row["document_name"],
            "content_type": row["content_type"],
            "document_status": row["document_status"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def upsert_share(
        self,
        *,
        document_id: str,
        owner_user_id: str,
        owner_email: str,
        recipient_user_id: str,
        recipient_email: str,
        permission: str,
        expires_at: str | None,
        document_name: str | None,
        content_type: str | None,
        document_status: str | None,
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        share_id = f"shr_{uuid.uuid4().hex}"

        with self._connect() as conn:
            existing = conn.execute(
                """
                SELECT share_id FROM document_shares
                WHERE document_id = ? AND recipient_user_id = ?
                """,
                (document_id, recipient_user_id),
            ).fetchone()

            if existing is None:
                conn.execute(
                    """
                    INSERT INTO document_shares (
                        share_id, document_id, owner_user_id, owner_email,
                        recipient_user_id, recipient_email, permission,
                        expires_at, revoked_at, document_name, content_type,
                        document_status, created_at, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)
                    """,
                    (
                        share_id,
                        document_id,
                        owner_user_id,
                        owner_email,
                        recipient_user_id,
                        recipient_email,
                        permission,
                        expires_at,
                        document_name,
                        content_type,
                        document_status,
                        now,
                        now,
                    ),
                )
            else:
                conn.execute(
                    """
                    UPDATE document_shares
                    SET owner_user_id = ?,
                        owner_email = ?,
                        recipient_email = ?,
                        permission = ?,
                        expires_at = ?,
                        revoked_at = NULL,
                        document_name = COALESCE(?, document_name),
                        content_type = COALESCE(?, content_type),
                        document_status = COALESCE(?, document_status),
                        updated_at = ?
                    WHERE document_id = ? AND recipient_user_id = ?
                    """,
                    (
                        owner_user_id,
                        owner_email,
                        recipient_email,
                        permission,
                        expires_at,
                        document_name,
                        content_type,
                        document_status,
                        now,
                        document_id,
                        recipient_user_id,
                    ),
                )

            row = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE document_id = ? AND recipient_user_id = ?
                """,
                (document_id, recipient_user_id),
            ).fetchone()

        return self._serialize_share(row)

    def get_active_share_for_recipient(
        self, document_id: str, recipient_user_id: str
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE document_id = ? AND recipient_user_id = ?
                """,
                (document_id, recipient_user_id),
            ).fetchone()
        if row is None or not self._is_share_active(row):
            return None
        return self._serialize_share(row)

    def list_shares_for_document(
        self, document_id: str, owner_user_id: str
    ) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE document_id = ? AND owner_user_id = ? AND revoked_at IS NULL
                ORDER BY created_at DESC
                """,
                (document_id, owner_user_id),
            ).fetchall()
        return [
            self._serialize_share(r)
            for r in rows
            if self._is_share_active(r)
        ]

    def update_share(
        self,
        document_id: str,
        owner_user_id: str,
        recipient_user_id: str,
        permission: str | None = None,
        expires_at: Any = _UNSET,
    ) -> dict[str, Any] | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE document_id = ? AND owner_user_id = ? AND recipient_user_id = ?
                  AND revoked_at IS NULL
                """,
                (document_id, owner_user_id, recipient_user_id),
            ).fetchone()
            if row is None:
                return None

            next_perm = permission if permission is not None else row["permission"]
            next_exp = row["expires_at"] if expires_at is _UNSET else expires_at

            conn.execute(
                """
                UPDATE document_shares
                SET permission = ?, expires_at = ?, updated_at = ?
                WHERE share_id = ?
                """,
                (next_perm, next_exp, now, row["share_id"]),
            )
            updated = conn.execute(
                "SELECT * FROM document_shares WHERE share_id = ?",
                (row["share_id"],),
            ).fetchone()
        return self._serialize_share(updated)

    def revoke_share(
        self, document_id: str, owner_user_id: str, recipient_user_id: str
    ) -> bool:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cursor = conn.execute(
                """
                UPDATE document_shares
                SET revoked_at = ?, updated_at = ?
                WHERE document_id = ? AND owner_user_id = ? AND recipient_user_id = ?
                  AND revoked_at IS NULL
                """,
                (now, now, document_id, owner_user_id, recipient_user_id),
            )
        return cursor.rowcount > 0

    def list_shared_with_me(self, recipient_user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE recipient_user_id = ? AND revoked_at IS NULL
                ORDER BY created_at DESC
                """,
                (recipient_user_id,),
            ).fetchall()
        return [
            self._serialize_share(r)
            for r in rows
            if self._is_share_active(r)
        ]

    def list_shared_by_me(self, owner_user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM document_shares
                WHERE owner_user_id = ? AND revoked_at IS NULL
                ORDER BY created_at DESC
                """,
                (owner_user_id,),
            ).fetchall()
        return [
            self._serialize_share(r)
            for r in rows
            if self._is_share_active(r)
        ]
