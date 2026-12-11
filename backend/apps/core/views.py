from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.core.responses import error_response, success_response


class HealthCheckView(APIView):
    """Health check endpoint verifying API and database availability."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        summary='API Health Check',
        description='Returns service health status and database connectivity.',
        tags=['System'],
    )
    def get(self, request):
        db_status = 'connected'
        try:
            connection.ensure_connection()
        except DatabaseError:
            db_status = 'unavailable'

        payload = {
            'status': 'ok' if db_status == 'connected' else 'degraded',
            'service': 'vibe-circle-backend',
            'version': 'v1',
            'database': db_status,
        }
        if db_status != 'connected':
            return error_response(
                message='Service degraded: database unavailable',
                errors=payload,
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return success_response(data=payload, message='Service is healthy')
