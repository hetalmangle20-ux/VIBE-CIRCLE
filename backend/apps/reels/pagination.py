from rest_framework.pagination import CursorPagination
from rest_framework.response import Response


class ReelFeedCursorPagination(CursorPagination):
    """Cursor pagination for high-throughput Reels feed without duplicate entries."""

    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 30
    ordering = ('-published_at', '-id')

    def get_paginated_response(self, data):
        return Response(
            {
                'success': True,
                'message': 'Reels retrieved successfully',
                'data': {
                    'results': data,
                    'pagination': {
                        'next': self.get_next_link(),
                        'previous': self.get_previous_link(),
                    },
                },
            }
        )
