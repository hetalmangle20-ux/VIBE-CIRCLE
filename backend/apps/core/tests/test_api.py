from io import BytesIO
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import DatabaseError
from django.test import SimpleTestCase
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from apps.core.storage import validate_document_file, validate_image_file, validate_video_file


class HealthCheckTests(SimpleTestCase):
    """Tests for the v1 health check endpoint without requiring live MySQL."""

    def setUp(self):
        self.client = APIClient()

    def test_v1_health_check_success(self):
        url = reverse('v1-health-check')
        with patch('apps.core.views.connection.ensure_connection', return_value=None):
            response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['success'])
        self.assertEqual(response.data['data']['status'], 'ok')
        self.assertEqual(response.data['data']['version'], 'v1')
        self.assertEqual(response.data['data']['database'], 'connected')

    def test_v1_health_check_degraded_when_db_unavailable(self):
        url = reverse('v1-health-check')
        with patch('apps.core.views.connection.ensure_connection', side_effect=DatabaseError('down')):
            response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertFalse(response.data['success'])
        self.assertEqual(response.data['errors']['database'], 'unavailable')


class OpenAPISchemaTests(SimpleTestCase):
    """Verify OpenAPI schema and Swagger UI endpoints resolve cleanly."""

    def setUp(self):
        self.client = APIClient()

    def test_schema_endpoint_returns_openapi_yaml(self):
        response = self.client.get(reverse('schema'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_swagger_ui_endpoint_returns_html(self):
        response = self.client.get(reverse('swagger-ui'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class MediaValidationTests(SimpleTestCase):
    """Tests for content-based media validation helpers."""

    def test_valid_image_passes(self):
        buf = BytesIO()
        Image.new('RGB', (10, 10), color='red').save(buf, format='PNG')
        upload = SimpleUploadedFile('test.png', buf.getvalue(), content_type='image/png')
        validate_image_file(upload)

    def test_fake_image_rejected(self):
        upload = SimpleUploadedFile('fake.png', b'not-an-image', content_type='image/png')
        with self.assertRaises(ValidationError):
            validate_image_file(upload)

    def test_valid_mp4_header_passes(self):
        upload = SimpleUploadedFile('clip.mp4', b'\x00\x00\x00\x18ftypmp42', content_type='video/mp4')
        validate_video_file(upload)

    def test_fake_video_rejected(self):
        upload = SimpleUploadedFile('fake.mp4', b'plain-text', content_type='video/mp4')
        with self.assertRaises(ValidationError):
            validate_video_file(upload)

    def test_valid_pdf_header_passes(self):
        upload = SimpleUploadedFile('doc.pdf', b'%PDF-1.4 sample', content_type='application/pdf')
        validate_document_file(upload)

    def test_fake_pdf_rejected(self):
        upload = SimpleUploadedFile('fake.pdf', b'not-a-pdf', content_type='application/pdf')
        with self.assertRaises(ValidationError):
            validate_document_file(upload)
