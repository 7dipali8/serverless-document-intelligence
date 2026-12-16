import sys
import unittest
import hashlib
from unittest.mock import Mock
from botocore.exceptions import ClientError

sys.path.insert(0, "src/validation")

import lambda_function as validator


class TestValidationWorkflow(unittest.TestCase):

    def setUp(self):
        validator.s3 = Mock()
        validator.table = Mock()
        validator.MAX_FILE_SIZE = 5 * 1024 * 1024

        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        validator.s3.get_object.return_value = {
            "Body": Mock(
                read=Mock(return_value=b"\x89PNG\r\n\x1a\n"),
                close=Mock()
            )
        }

        self.bucket = "test-bucket"
        self.key = "uploads/user001/invoice.png"
        self.user_id = "user001"
        self.etag = "abc123"

        self.document_id = hashlib.sha256(
            f"{self.bucket}/{self.key}/{self.etag}".encode()
        ).hexdigest()

        self.event = {
            "bucket": self.bucket,
            "object_key": self.key,
            "user_id": self.user_id,
            "document_id": self.document_id,
            "etag": self.etag
        }

    def test_valid_workflow_input(self):
        result = validator.process_workflow_input(self.event)

        self.assertEqual(result["status"], "RECEIVED")
        self.assertEqual(result["document_id"], self.document_id)
        self.assertEqual(result["user_id"], self.user_id)
        validator.table.put_item.assert_called_once()

        saved_item = validator.table.put_item.call_args.kwargs["Item"]
        self.assertEqual(saved_item["status"], "RECEIVED")
        self.assertEqual(saved_item["bucket"], self.bucket)

    def test_reject_unsupported_file(self):
        event = dict(self.event)
        event["object_key"] = "uploads/user001/invoice.exe"

        result = validator.process_workflow_input(event)

        self.assertEqual(result["status"], "REJECTED")
        self.assertEqual(result["reason"], "Unsupported file extension")
        validator.table.put_item.assert_not_called()

    def test_reject_mismatched_user_id(self):
        event = dict(self.event)
        event["user_id"] = "another-user"

        with self.assertRaisesRegex(
            ValueError, "Workflow user ID does not match upload path"
        ):
            validator.process_workflow_input(event)

        validator.table.put_item.assert_not_called()

    def test_reject_mismatched_document_id(self):
        event = dict(self.event)
        event["document_id"] = "incorrect-document-id"

        with self.assertRaisesRegex(
            ValueError, "Document ID does not match uploaded object"
        ):
            validator.process_workflow_input(event)

        validator.table.put_item.assert_not_called()

    def test_reject_mismatched_etag(self):
        event = dict(self.event)
        event["etag"] = "different-etag"

        with self.assertRaisesRegex(
            ValueError, "Workflow ETag does not match uploaded object"
        ):
            validator.process_workflow_input(event)

        validator.table.put_item.assert_not_called()

    def test_duplicate_workflow_document(self):
        validator.table.put_item.side_effect = ClientError(
            {
                "Error": {
                    "Code": "ConditionalCheckFailedException",
                    "Message": "Duplicate item"
                }
            },
            "PutItem"
        )

        result = validator.process_workflow_input(self.event)

        self.assertEqual(result["status"], "DUPLICATE")
        self.assertEqual(result["document_id"], self.document_id)

    def test_missing_required_workflow_field(self):
        event = dict(self.event)
        del event["document_id"]

        with self.assertRaisesRegex(
            ValueError, "Missing workflow fields"
        ):
            validator.process_workflow_input(event)


if __name__ == "__main__":
    unittest.main(verbosity=2)
