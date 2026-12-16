import sys
import unittest
from unittest.mock import Mock
from botocore.exceptions import ClientError

sys.path.insert(0, "src/validation")

import lambda_function as validator


class TestDocumentValidator(unittest.TestCase):

    def setUp(self):
        validator.s3 = Mock()
        validator.s3.get_object.return_value = {
            "Body": Mock(
                read=Mock(return_value=b"\x89PNG\r\n\x1a\n")
            )
        }
        validator.table = Mock()
        validator.MAX_FILE_SIZE = 10 * 1024 * 1024

    def test_valid_png_document(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        valid, result = validator.validate_document(
            "test-bucket",
            "uploads/user001/invoice.png"
        )

        self.assertTrue(valid)
        self.assertEqual(result["user_id"], "user001")
        self.assertEqual(result["file_size"], 1024)
        self.assertEqual(result["content_type"], "image/png")
        self.assertEqual(result["etag"], "abc123")

    def test_reject_unsupported_extension(self):
        valid, reason = validator.validate_document(
            "test-bucket",
            "uploads/user001/document.exe"
        )

        self.assertFalse(valid)
        self.assertEqual(reason, "Unsupported file extension")
        validator.s3.head_object.assert_not_called()

    def test_reject_oversized_file(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 11 * 1024 * 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        valid, reason = validator.validate_document(
            "test-bucket",
            "uploads/user001/invoice.png"
        )

        self.assertFalse(valid)
        self.assertEqual(
            reason,
            "Document exceeds maximum allowed size"
        )

    def test_reject_invalid_upload_path(self):
        valid, reason = validator.validate_document(
            "test-bucket",
            "documents/user001/invoice.png"
        )

        self.assertFalse(valid)
        self.assertEqual(reason, "Invalid upload path")
        validator.s3.head_object.assert_not_called()

    def test_reject_mismatched_content_type(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "application/pdf",
            "ETag": '"abc123"'
        }

        valid, reason = validator.validate_document(
            "test-bucket",
            "uploads/user001/invoice.png"
        )

        self.assertFalse(valid)
        self.assertEqual(
            reason,
            "File content type does not match extension"
        )

    def test_register_valid_document(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        record = {
            "eventName": "ObjectCreated:Put",
            "s3": {
                "bucket": {"name": "test-bucket"},
                "object": {"key": "uploads/user001/invoice.png"}
            }
        }

        result = validator.process_record(record)

        self.assertEqual(result["status"], "RECEIVED")
        self.assertEqual(result["user_id"], "user001")
        validator.table.put_item.assert_called_once()

        saved_item = validator.table.put_item.call_args.kwargs["Item"]
        self.assertEqual(saved_item["status"], "RECEIVED")
        self.assertEqual(saved_item["user_id"], "user001")

    def test_ignore_duplicate_document_event(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        validator.table.put_item.side_effect = ClientError(
            {
                "Error": {
                    "Code": "ConditionalCheckFailedException",
                    "Message": "Duplicate item"
                }
            },
            "PutItem"
        )

        record = {
            "eventName": "ObjectCreated:Put",
            "s3": {
                "bucket": {"name": "test-bucket"},
                "object": {"key": "uploads/user001/invoice.png"}
            }
        }

        result = validator.process_record(record)

        self.assertEqual(result["status"], "DUPLICATE")
        validator.table.put_item.assert_called_once()


    def test_reject_empty_document(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 0,
            "ContentType": "image/png",
            "ETag": '"empty123"'
        }

        valid, reason = validator.validate_document(
            "test-bucket",
            "uploads/user001/empty.png"
        )

        self.assertFalse(valid)
        self.assertEqual(reason, "Empty document")

    def test_s3_head_object_error_propagates(self):
        validator.s3.head_object.side_effect = ClientError(
            {
                "Error": {
                    "Code": "NoSuchKey",
                    "Message": "Object does not exist"
                }
            },
            "HeadObject"
        )

        with self.assertRaises(ClientError):
            validator.validate_document(
                "test-bucket",
                "uploads/user001/missing.png"
            )

    def test_dynamodb_unexpected_error_propagates(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"abc123"'
        }

        validator.table.put_item.side_effect = ClientError(
            {
                "Error": {
                    "Code": "AccessDeniedException",
                    "Message": "Access denied"
                }
            },
            "PutItem"
        )

        record = {
            "eventName": "ObjectCreated:Put",
            "s3": {
                "bucket": {"name": "test-bucket"},
                "object": {"key": "uploads/user001/invoice.png"}
            }
        }

        with self.assertRaises(ClientError):
            validator.process_record(record)

    def test_reject_fake_png_signature(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
            "ETag": '"fake123"'
        }
        validator.s3.get_object.return_value = {
            "Body": Mock(read=Mock(return_value=b"NOT_A_PNG"))
        }

        valid, reason = validator.validate_document(
            "test-bucket",
            "uploads/user001/fake.png"
        )

        self.assertFalse(valid)
        self.assertEqual(
            reason,
            "File signature does not match extension"
        )

    def test_valid_jpeg_signature(self):
        validator.s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/jpeg",
            "ETag": '"jpeg123"'
        }
        validator.s3.get_object.return_value = {
            "Body": Mock(read=Mock(return_value=b"\xff\xd8\xff\xe0JFIF"))
        }

        valid, result = validator.validate_document(
            "test-bucket",
            "uploads/user001/photo.jpg"
        )

        self.assertTrue(valid)
        self.assertEqual(result["content_type"], "image/jpeg")


if __name__ == "__main__":
    unittest.main(verbosity=2)
