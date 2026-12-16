import unittest
from io import BytesIO
from unittest.mock import patch

from botocore.exceptions import ClientError
from docx import Document
from openpyxl import Workbook
from pypdf import PdfWriter

from src.textract_processor import lambda_function as processor


class TestTextractProcessor(unittest.TestCase):

    def setUp(self):
        self.s3_patcher = patch.object(processor, "s3")
        self.textract_patcher = patch.object(processor, "textract")

        self.mock_s3 = self.s3_patcher.start()
        self.mock_textract = self.textract_patcher.start()

        self.addCleanup(self.s3_patcher.stop)
        self.addCleanup(self.textract_patcher.stop)

        self.mock_s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "image/png",
        }

        self.mock_textract.detect_document_text.return_value = {
            "Blocks": [
                {
                    "BlockType": "LINE",
                    "Text": "Document Number 123",
                    "Confidence": 98.765,
                },
                {
                    "BlockType": "LINE",
                    "Text": "Total Amount 500",
                    "Confidence": 96.5,
                },
                {
                    "BlockType": "WORD",
                    "Text": "Document",
                    "Confidence": 99.0,
                },
            ]
        }

        self.event = {
            "bucket": "document-intelligence-test",
            "object_key": "uploads/test-user/sample.png",
            "document_id": "document-123",
            "user_id": "test-user",
        }

    def prepare_document(self, filename, content_type, data):
        self.event["object_key"] = f"uploads/test-user/{filename}"
        self.mock_s3.head_object.return_value = {
            "ContentLength": len(data),
            "ContentType": content_type,
        }
        self.mock_s3.get_object.return_value = {
            "Body": BytesIO(data)
        }

    @staticmethod
    def create_pdf():
        writer = PdfWriter()
        writer.add_blank_page(width=300, height=300)
        output = BytesIO()
        writer.write(output)
        return output.getvalue()

    @staticmethod
    def create_docx():
        document = Document()
        document.add_paragraph("General business document")
        document.add_paragraph("Document reference: DOC-123")
        output = BytesIO()
        document.save(output)
        return output.getvalue()

    @staticmethod
    def create_xlsx():
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Records"
        sheet.append(["Reference", "Status"])
        sheet.append(["DOC-123", "Processed"])
        output = BytesIO()
        workbook.save(output)
        workbook.close()
        return output.getvalue()

    def test_successful_image_text_extraction(self):
        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "EXTRACTED")
        self.assertEqual(response["body"]["line_count"], 2)
        self.assertEqual(
            response["body"]["extracted_text"],
            "Document Number 123\nTotal Amount 500",
        )
        self.assertEqual(
            response["body"]["extraction_method"], "TEXTRACT"
        )
        self.assertEqual(
            response["body"]["average_confidence"], 97.63
        )
        self.mock_textract.detect_document_text.assert_called_once()

    def test_no_text_found_in_image(self):
        self.mock_textract.detect_document_text.return_value = {
            "Blocks": []
        }

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "NO_TEXT_FOUND")
        self.assertEqual(response["body"]["line_count"], 0)
        self.assertEqual(response["body"]["average_confidence"], 0)

    def test_extract_txt_document(self):
        data = b"General document\nReference: DOC-123"
        self.prepare_document("sample.txt", "text/plain", data)

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "EXTRACTED")
        self.assertEqual(
            response["body"]["extracted_text"],
            "General document\nReference: DOC-123",
        )
        self.assertEqual(response["body"]["extraction_method"], "UTF8")
        self.assertNotIn("average_confidence", response["body"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_extract_docx_document(self):
        data = self.create_docx()
        content_type = (
            "application/vnd.openxmlformats-officedocument."
            "wordprocessingml.document"
        )
        self.prepare_document("sample.docx", content_type, data)

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "EXTRACTED")
        self.assertIn(
            "General business document",
            response["body"]["extracted_text"],
        )
        self.assertIn(
            "Document reference: DOC-123",
            response["body"]["extracted_text"],
        )
        self.assertEqual(
            response["body"]["extraction_method"], "PYTHON_DOCX"
        )
        self.assertNotIn("average_confidence", response["body"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_extract_xlsx_document(self):
        data = self.create_xlsx()
        content_type = (
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        )
        self.prepare_document("sample.xlsx", content_type, data)

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "EXTRACTED")
        self.assertIn("Sheet: Records", response["body"]["extracted_text"])
        self.assertIn("DOC-123 | Processed", response["body"]["extracted_text"])
        self.assertEqual(
            response["body"]["extraction_method"], "OPENPYXL"
        )
        self.assertNotIn("average_confidence", response["body"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_extract_pdf_document(self):
        data = self.create_pdf()
        self.prepare_document("sample.pdf", "application/pdf", data)

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(response["body"]["status"], "NO_TEXT_FOUND")
        self.assertEqual(response["body"]["extraction_method"], "PYPDF")
        self.assertNotIn("average_confidence", response["body"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_reject_content_type_mismatch(self):
        self.mock_s3.head_object.return_value = {
            "ContentLength": 1024,
            "ContentType": "application/pdf",
        }

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("content type", response["body"]["error"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_reject_unsupported_extension(self):
        event = dict(self.event)
        event["object_key"] = "uploads/test-user/sample.exe"

        response = processor.lambda_handler(event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("Unsupported", response["body"]["error"])

    def test_reject_oversized_document(self):
        self.mock_s3.head_object.return_value = {
            "ContentLength": processor.MAX_DOCUMENT_SIZE + 1,
            "ContentType": "image/png",
        }

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("5 MB", response["body"]["error"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_reject_empty_document(self):
        self.mock_s3.head_object.return_value = {
            "ContentLength": 0,
            "ContentType": "image/png",
        }

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("empty", response["body"]["error"])

    def test_reject_invalid_upload_path(self):
        event = dict(self.event)
        event["object_key"] = "uploads/another-user/sample.png"

        response = processor.lambda_handler(event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("upload path", response["body"]["error"])
        self.mock_textract.detect_document_text.assert_not_called()

    def test_reject_missing_event_fields(self):
        event = {"bucket": self.event["bucket"]}

        response = processor.lambda_handler(event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("required", response["body"]["error"])

    def test_reject_invalid_txt_encoding(self):
        self.prepare_document("sample.txt", "text/plain", b"\xff\xfe")

        response = processor.lambda_handler(self.event, None)

        self.assertEqual(response["statusCode"], 400)
        self.assertIn("UTF-8", response["body"]["error"])

    def test_s3_error_propagates(self):
        self.mock_s3.head_object.side_effect = ClientError(
            {
                "Error": {
                    "Code": "AccessDenied",
                    "Message": "Access denied",
                }
            },
            "HeadObject",
        )

        with self.assertRaises(ClientError):
            processor.lambda_handler(self.event, None)

    def test_textract_error_propagates(self):
        self.mock_textract.detect_document_text.side_effect = ClientError(
            {
                "Error": {
                    "Code": "InvalidS3ObjectException",
                    "Message": "Invalid S3 object",
                }
            },
            "DetectDocumentText",
        )

        with self.assertRaises(ClientError):
            processor.lambda_handler(self.event, None)


if __name__ == "__main__":
    unittest.main()
