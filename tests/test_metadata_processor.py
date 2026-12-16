import json
import os
import unittest
from decimal import Decimal
from unittest.mock import patch

from botocore.exceptions import ClientError

from src.metadata_processor import lambda_function as processor


class TestMetadataProcessor(unittest.TestCase):

    def setUp(self):
        self.table_patcher = patch.object(processor, "table")
        self.sns_patcher = patch.object(processor, "sns")

        self.mock_table = self.table_patcher.start()
        self.mock_sns = self.sns_patcher.start()

        self.addCleanup(self.table_patcher.stop)
        self.addCleanup(self.sns_patcher.stop)

        self.env_patcher = patch.dict(
            os.environ,
            {
                "NOTIFICATIONS_TOPIC_ARN":
                    "arn:aws:sns:ap-south-1:123456789012:test-topic"
            }
        )
        self.env_patcher.start()
        self.addCleanup(self.env_patcher.stop)

        self.event = {
            "user_id": "user001",
            "document_id": "document-123",
            "bucket": "test-bucket",
            "object_key": "uploads/user001/invoice.png",
            "extraction": {
                "status": "EXTRACTED",
                "extracted_text": "Invoice Number 123",
                "lines": [
                    {
                        "text": "Invoice Number 123",
                        "confidence": 98.76
                    }
                ],
                "line_count": 1,
                "average_confidence": 98.76
            }
        }

    def test_successful_result_processing(self):
        result = processor.lambda_handler(self.event, None)

        self.assertEqual(result["status"], "EXTRACTED")
        self.assertEqual(result["document_id"], "document-123")
        self.assertEqual(result["notification_status"], "PUBLISHED")

        self.assertEqual(self.mock_table.update_item.call_count, 2)
        self.mock_sns.publish.assert_called_once()

    def test_dynamodb_update_contains_extraction_results(self):
        processor.process_result(self.event)

        first_update = self.mock_table.update_item.call_args_list[0].kwargs
        values = first_update["ExpressionAttributeValues"]

        self.assertEqual(values[":status"], "EXTRACTED")
        self.assertEqual(
            values[":extracted_text"],
            "Invoice Number 123"
        )
        self.assertEqual(values[":line_count"], 1)
        self.assertEqual(
            values[":average_confidence"],
            Decimal("98.76")
        )
        self.assertEqual(values[":notification_status"], "PENDING")
        self.assertEqual(
            values[":lines"][0]["confidence"],
            Decimal("98.76")
        )

    def test_sns_notification_does_not_contain_extracted_text(self):
        processor.process_result(self.event)

        message = json.loads(
            self.mock_sns.publish.call_args.kwargs["Message"]
        )

        self.assertEqual(
            message["event_type"],
            "DOCUMENT_PROCESSED"
        )
        self.assertEqual(message["document_id"], "document-123")
        self.assertNotIn("extracted_text", message)

    def test_no_text_found_result(self):
        event = dict(self.event)
        event["extraction"] = {
            "status": "NO_TEXT_FOUND",
            "extracted_text": "",
            "lines": [],
            "line_count": 0,
            "average_confidence": 0
        }

        result = processor.process_result(event)

        self.assertEqual(result["status"], "NO_TEXT_FOUND")
        self.assertEqual(result["line_count"], 0)
        self.mock_sns.publish.assert_called_once()

    def test_missing_required_field(self):
        event = dict(self.event)
        del event["document_id"]

        with self.assertRaisesRegex(ValueError, "Missing required fields"):
            processor.process_result(event)

        self.mock_table.update_item.assert_not_called()
        self.mock_sns.publish.assert_not_called()

    def test_invalid_extraction_status(self):
        event = dict(self.event)
        event["extraction"] = dict(self.event["extraction"])
        event["extraction"]["status"] = "FAILED"

        with self.assertRaisesRegex(ValueError, "Unsupported extraction status"):
            processor.process_result(event)

        self.mock_table.update_item.assert_not_called()

    def test_invalid_line_count(self):
        event = dict(self.event)
        event["extraction"] = dict(self.event["extraction"])
        event["extraction"]["line_count"] = 5

        with self.assertRaisesRegex(ValueError, "line_count"):
            processor.process_result(event)

        self.mock_table.update_item.assert_not_called()

    def test_missing_topic_arn(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(
                ValueError,
                "NOTIFICATIONS_TOPIC_ARN"
            ):
                processor.process_result(self.event)

        self.mock_table.update_item.assert_not_called()
        self.mock_sns.publish.assert_not_called()

    def test_sns_failure_leaves_notification_pending(self):
        self.mock_sns.publish.side_effect = ClientError(
            {
                "Error": {
                    "Code": "AccessDenied",
                    "Message": "SNS publish denied"
                }
            },
            "Publish"
        )

        with self.assertRaises(ClientError):
            processor.process_result(self.event)

        self.mock_table.update_item.assert_called_once()
        values = (
            self.mock_table.update_item.call_args.kwargs[
                "ExpressionAttributeValues"
            ]
        )
        self.assertEqual(values[":notification_status"], "PENDING")

    def test_dynamodb_failure_prevents_notification(self):
        self.mock_table.update_item.side_effect = ClientError(
            {
                "Error": {
                    "Code": "ConditionalCheckFailedException",
                    "Message": "Document record does not exist"
                }
            },
            "UpdateItem"
        )

        with self.assertRaises(ClientError):
            processor.process_result(self.event)

        self.mock_sns.publish.assert_not_called()

    def test_notification_marked_published_after_sns(self):
        processor.process_result(self.event)

        second_update = self.mock_table.update_item.call_args_list[1].kwargs

        self.assertEqual(
            second_update["ExpressionAttributeValues"],
            {":published": "PUBLISHED"}
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
