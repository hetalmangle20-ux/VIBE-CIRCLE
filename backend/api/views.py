from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(['GET'])
def health_check(request):
    """Return basic service health status for the API."""
    return Response({'status': 'ok', 'service': 'vibe-circle-backend'})
