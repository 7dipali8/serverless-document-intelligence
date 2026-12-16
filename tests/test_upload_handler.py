import os
import unittest
from unittest.mock import patch

from botocore.exceptions import ClientError

from src.upload_handler import lambda_function as intake


class TestUploadHandler(unittest.TestCase):

    def setUp(self):
        self.patcher = patch.object(intake, "stepfunctions")
        self.mock_sfn = self.patcher.start()
        self.addCleanup(self.patcher.stop)

        self.env_patcher = patch.dict(
            os.environ,
            {"STATE_MACHINE_ARN": "arn:aws:states:ap-south-1:123456789012:stateMachine:test"},
        )
        self.env_patcher.start()
        self.addCleanup(self.env_patcher.stop)

        self.mock_sfn.start_execution.return_value = {
            "executionArn": "arn:aws:states:ap-south-1:123456789012:execution:test:doc-test"
        }

        self.record = {
            "eventName": "ObjectCreated:Put",
            "s3": {
                "bucket": {"name": "test-bucket"},
                "object": {
                    "key": "uploads/user001/invoice.png",
                    "eTag": '"abc123"'
                }
            }
        }

    def test_successful_workflow_start(self):
        result = intake.process_record(self.record)

        self.assertEqual(result["status"], "STARTED")
        self.assertEqual(result["user_id"], "user001")
        self.assertIn("document_id", result)
        self.mock_sfn.start_execution.assert_called_once()

    def test_workflow_receives_expected_input(self):
        intake.process_record(self.record)

        import json
        call = self.mock_sfn.start_execution.call_args.kwargs
        workflow_input = json.loads(call["input"])

        self.assertEqual(workflow_input["bucket"], "test-bucket")
        self.assertEqual(
            workflow_input["object_key"],
            "uploads/user001/invoice.png"
        )
        self.assertEqual(workflow_input["user_id"], "user001")
        self.assertEqual(workflow_input["etag"], "abc123")

    def test_duplicate_execution(self):
        self.mock_sfn.start_execution.side_effect = ClientError(
            {
                "Error": {
                    "Code": "ExecutionAlreadyExists",
                    "Message": "Execution already exists"
                }
            },
            "StartExecution"
        )

        result = intake.process_record(self.record)

        self.assertEqual(result["status"], "DUPLICATE")

    def test_ignore_non_upload_event(self):
        record = dict(self.record)
        record["eventName"] = "ObjectRemoved:Delete"

        result = intake.process_record(record)

        self.assertEqual(result["status"], "IGNORED")
        self.mock_sfn.start_execution.assert_not_called()

    def test_reject_invalid_upload_path(self):
        record = dict(self.record)
        record["s3"] = {
            "bucket": {"name": "test-bucket"},
            "object": {
                "key": "documents/user001/invoice.png"
            }
        }

        result = intake.process_record(record)

        self.assertEqual(result["status"], "REJECTED")
        self.mock_sfn.start_execution.assert_not_called()

    def test_missing_state_machine_arn(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(ValueError):
                intake.process_record(self.record)

    def test_other_step_functions_errors_propagate(self):
        self.mock_sfn.start_execution.side_effect = ClientError(
            {
                "Error": {
                    "Code": "AccessDeniedException",
                    "Message": "Access denied"
                }
            },
            "StartExecution"
        )

        with self.assertRaises(ClientError):
            intake.process_record(self.record)


if __name__ == "__main__":
    unittest.main(verbosity=2)
