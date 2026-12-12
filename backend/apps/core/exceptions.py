import logging
from django.core.exceptions import PermissionDenied, ValidationError as DjangoValidationError
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger('vibe_circle')


def custom_exception_handler(exc: Exception, context: dict) -> Response:
    """Centralized DRF exception handler returning a consistent error envelope."""
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(exc.message_dict if hasattr(exc, 'message_dict') else exc.messages)

    response = exception_handler(exc, context)

    if response is None:
        logger.exception('Unhandled server exception in %s', context.get('view'))
        return Response(
            {
                'success': False,
                'message': 'An unexpected server error occurred.',
                'errors': {},
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    errors = response.data
    message = 'Request failed'

    if isinstance(exc, ValidationError):
        message = 'Validation failed'
    elif isinstance(exc, Http404):
        message = 'Resource not found'
    elif isinstance(exc, PermissionDenied):
        message = 'Permission denied'
    elif isinstance(exc, APIException):
        if isinstance(errors, dict) and 'detail' in errors:
            message = str(errors['detail'])
        elif isinstance(exc.detail, str):
            message = exc.detail

    if isinstance(errors, dict) and 'detail' in errors and len(errors) == 1:
        errors = {}

    response.data = {
        'success': False,
        'message': message,
        'errors': errors,
    }
    return response
