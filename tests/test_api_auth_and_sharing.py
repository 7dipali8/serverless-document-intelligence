import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock

from botocore.exceptions import ClientError
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src" / "api"))

import auth_store  # noqa: E402
import main as api_main  # noqa: E402


class TestApiAuthAndSharing(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        db_path = os.path.join(self.temp_dir.name, "test_auth.db")
        os.environ["AUTH_SECRET_KEY"] = "test-signing-secret-key-for-unit-tests"
        api_main.auth_store = auth_store.AuthAndShareStore(db_path=db_path)

        # Mock AWS clients so tests run completely offline without AWS calls
        self.docs_by_key = {}

        def fake_get_item(Key):
            item = self.docs_by_key.get((Key["user_id"], Key["document_id"]))
            return {"Item": item} if item else {}

        def fake_query(**kwargs):
            uid = kwargs["ExpressionAttributeValues"][":uid"]
            items = [
                doc
                for (owner_id, _), doc in self.docs_by_key.items()
                if owner_id == uid
            ]
            return {"Items": items}

        api_main.documents_table = Mock()
        api_main.documents_table.get_item.side_effect = fake_get_item
        api_main.documents_table.query.side_effect = fake_query

        api_main.s3 = Mock()
        api_main.s3.generate_presigned_url.return_value = (
            "https://example-presigned-s3-url.local/put"
        )

        self.client = TestClient(api_main.app)

    def tearDown(self):
        os.environ.pop("AUTH_SECRET_KEY", None)
        self.temp_dir.cleanup()

    def _register(self, full_name: str, email: str, password: str = "StrongPass123!"):
        return self.client.post(
            "/api/auth/register",
            json={
                "full_name": full_name,
                "email": email,
                "password": password,
            },
        )

    def _login(self, email: str, password: str = "StrongPass123!"):
        return self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
        )

    def test_register_hashes_password_and_creates_unique_user(self):
        res = self._register("Alice Tester", "alice@example.com", "MySecretPass99")
        self.assertEqual(res.status_code, 201)
        data = res.json()
        user = data["user"]
        self.assertTrue(user["user_id"].startswith("usr_"))
        self.assertNotIn("/", user["user_id"])
        self.assertEqual(user["email"], "alice@example.com")
        self.assertNotIn("password", user)
        self.assertNotIn("password_hash", user)

        # Verify stored password in SQLite is PBKDF2 hashed, not plaintext
        with api_main.auth_store._connect() as conn:
            row = conn.execute(
                "SELECT password_hash FROM users WHERE email = ?",
                ("alice@example.com",),
            ).fetchone()
        self.assertIsNotNone(row)
        self.assertNotEqual(row["password_hash"], "MySecretPass99")
        self.assertTrue(row["password_hash"].startswith("pbkdf2_sha256$"))
        self.assertTrue(
            auth_store.verify_password("MySecretPass99", row["password_hash"])
        )

        # Duplicate email rejected
        dup = self._register("Alice Two", "ALICE@example.com", "OtherPass99")
        self.assertEqual(dup.status_code, 409)

    def test_login_and_auth_enforcement(self):
        self._register("Alice Tester", "alice@example.com", "StrongPass123!")

        # Unauthenticated requests must fail with 401
        self.assertEqual(self.client.get("/api/documents").status_code, 401)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(
            self.client.post(
                "/api/uploads/presign",
                json={
                    "filename": "doc.pdf",
                    "content_type": "application/pdf",
                    "file_size": 100,
                },
            ).status_code,
            401,
        )

        # Unregistered email must prompt the user to create an account
        missing = self._login("newuser@example.com", "SomePassword123!")
        self.assertEqual(missing.status_code, 401)
        self.assertEqual(
            missing.json()["detail"],
            "You don't have an account yet. Please create an account first.",
        )

        # Registered email with incorrect password must show a specific message
        bad = self._login("alice@example.com", "WrongPass!")
        self.assertEqual(bad.status_code, 401)
        self.assertEqual(
            bad.json()["detail"],
            "Incorrect password. Please try again.",
        )

        # Valid login returns bearer token and user identity
        ok = self._login("alice@example.com", "StrongPass123!")
        self.assertEqual(ok.status_code, 200)
        body = ok.json()
        token = body["access_token"]
        user_id = body["user"]["user_id"]

        # Profile read & update
        headers = {"Authorization": f"Bearer {token}"}
        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["user_id"], user_id)

        updated = self.client.patch(
            "/api/auth/me",
            headers=headers,
            json={"full_name": "Alice Updated"},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["full_name"], "Alice Updated")

        # Presigned upload key is isolated to this user's user_id
        presign = self.client.post(
            "/api/uploads/presign",
            headers=headers,
            json={
                "filename": "report.pdf",
                "content_type": "application/pdf",
                "file_size": 2048,
            },
        )
        self.assertEqual(presign.status_code, 200)
        self.assertTrue(
            presign.json()["object_key"].startswith(f"uploads/{user_id}/")
        )

        # Logout revokes token
        out = self.client.post("/api/auth/logout", headers=headers)
        self.assertEqual(out.status_code, 200)
        self.assertEqual(
            self.client.get("/api/auth/me", headers=headers).status_code, 401
        )

    def test_cross_user_isolation_and_authenticated_sharing(self):
        alice_reg = self._register("Alice Owner", "alice@example.com").json()["user"]
        bob_reg = self._register("Bob Collaborator", "bob@example.com").json()["user"]
        charlie_reg = self._register("Charlie Outsider", "charlie@example.com").json()["user"]

        alice_token = self._login("alice@example.com").json()["access_token"]
        bob_token = self._login("bob@example.com").json()["access_token"]
        charlie_token = self._login("charlie@example.com").json()["access_token"]

        alice_headers = {"Authorization": f"Bearer {alice_token}"}
        bob_headers = {"Authorization": f"Bearer {bob_token}"}
        charlie_headers = {"Authorization": f"Bearer {charlie_token}"}

        doc_id = "a" * 64
        self.docs_by_key[(alice_reg["user_id"], doc_id)] = {
            "user_id": alice_reg["user_id"],
            "document_id": doc_id,
            "object_key": f"uploads/{alice_reg['user_id']}/{'b'*32}_secret-report.pdf",
            "content_type": "application/pdf",
            "status": "EXTRACTED",
            "extracted_text": "Confidential quarterly report",
            "line_count": 1,
            "created_at": "2026-12-17T10:00:00+00:00",
        }

        # Bob and Charlie cannot list or view Alice's private document
        self.assertEqual(
            self.client.get("/api/documents", headers=bob_headers).json()["count"], 0
        )
        self.assertEqual(
            self.client.get(f"/api/documents/{doc_id}", headers=bob_headers).status_code,
            404,
        )
        # Bob cannot share Alice's document
        self.assertEqual(
            self.client.post(
                f"/api/documents/{doc_id}/shares",
                headers=bob_headers,
                json={"recipient_email": "charlie@example.com", "permission": "viewer"},
            ).status_code,
            404,
        )

        # Alice shares the document with Bob as viewer
        future_exp = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
        share_res = self.client.post(
            f"/api/documents/{doc_id}/shares",
            headers=alice_headers,
            json={
                "recipient_email": "bob@example.com",
                "permission": "viewer",
                "expires_at": future_exp,
            },
        )
        self.assertEqual(share_res.status_code, 201)
        self.assertEqual(share_res.json()["permission"], "viewer")
        self.assertEqual(share_res.json()["document_name"], "secret-report.pdf")

        # Bob can now open the shared document with viewer role, Charlie still cannot
        bob_doc = self.client.get(f"/api/documents/{doc_id}", headers=bob_headers)
        self.assertEqual(bob_doc.status_code, 200)
        self.assertEqual(bob_doc.json()["access_role"], "viewer")
        self.assertEqual(bob_doc.json()["shared_by"], "alice@example.com")
        self.assertEqual(
            self.client.get(
                f"/api/documents/{doc_id}", headers=charlie_headers
            ).status_code,
            404,
        )

        # Shared-with-me and Shared-by-me views reflect the active share
        bob_in = self.client.get("/api/shares/with-me", headers=bob_headers)
        self.assertEqual(bob_in.status_code, 200)
        self.assertEqual(bob_in.json()["count"], 1)
        self.assertEqual(bob_in.json()["shares"][0]["document_id"], doc_id)

        alice_out = self.client.get("/api/shares/by-me", headers=alice_headers)
        self.assertEqual(alice_out.status_code, 200)
        self.assertEqual(alice_out.json()["count"], 1)

        # Bob cannot revoke or modify Alice's share
        self.assertEqual(
            self.client.delete(
                f"/api/documents/{doc_id}/shares/{bob_reg['user_id']}",
                headers=bob_headers,
            ).status_code,
            404,
        )

        # Editor permission is not offered because document editing is not implemented.
        patch_res = self.client.patch(
            f"/api/documents/{doc_id}/shares/{bob_reg['user_id']}",
            headers=alice_headers,
            json={"permission": "editor"},
        )
        self.assertEqual(patch_res.status_code, 422)

        # Alice revokes Bob's access -> Bob loses access immediately
        del_res = self.client.delete(
            f"/api/documents/{doc_id}/shares/{bob_reg['user_id']}",
            headers=alice_headers,
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(
            self.client.get(f"/api/documents/{doc_id}", headers=bob_headers).status_code,
            404,
        )
        self.assertEqual(
            self.client.get("/api/shares/with-me", headers=bob_headers).json()["count"],
            0,
        )
        self.assertEqual(charlie_reg["email"], "charlie@example.com")

    def test_dynamodb_query_access_denied_returns_503(self):
        self._register("Alice Tester", "alice@example.com")
        token = self._login("alice@example.com").json()["access_token"]
        api_main.documents_table.query.side_effect = ClientError(
            {"Error": {"Code": "AccessDeniedException", "Message": "Denied"}},
            "Query",
        )
        res = self.client.get(
            "/api/documents",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res.status_code, 503)


if __name__ == "__main__":
    unittest.main()
