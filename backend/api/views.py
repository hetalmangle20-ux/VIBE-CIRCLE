from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def health_check(request):
    """Return basic service health status for the API without exposing sensitive details."""
    return Response({'status': 'ok', 'service': 'vibe-circle-backend'})
