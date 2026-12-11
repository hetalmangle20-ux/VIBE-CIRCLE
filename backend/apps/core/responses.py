from typing import Any
from rest_framework import status
from rest_framework.response import Response


def success_response(
    data: Any = None,
    message: str = 'Success',
    status_code: int = status.HTTP_200_OK,
) -> Response:
    """Return a standardized success API response."""
    payload = {
        'success': True,
        'message': message,
        'data': data if data is not None else {},
    }
    return Response(payload, status=status_code)


def error_response(
    message: str = 'Request failed',
    errors: Any = None,
    status_code: int = status.HTTP_400_BAD_REQUEST,
) -> Response:
    """Return a standardized error API response."""
    payload = {
        'success': False,
        'message': message,
        'errors': errors if errors is not None else {},
    }
    return Response(payload, status=status_code)
