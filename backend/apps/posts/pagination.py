from rest_framework.pagination import CursorPagination
from rest_framework.response import Response


class PostFeedCursorPagination(CursorPagination):
    """Cursor pagination for Home Feed to prevent duplicate or skipped posts."""

    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 50
    ordering = ('-published_at', '-id')

    def get_paginated_response(self, data):
        return Response(
            {
                'success': True,
                'message': 'Posts retrieved successfully',
                'data': {
                    'results': data,
                    'pagination': {
                        'next': self.get_next_link(),
                        'previous': self.get_previous_link(),
                    },
                },
            }
        )
