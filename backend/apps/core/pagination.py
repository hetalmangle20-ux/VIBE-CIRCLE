import math
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class StandardResultsSetPagination(PageNumberPagination):
    """Standard page-number pagination with standardized response envelope."""

    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        total_count = self.page.paginator.count
        page_size = self.get_page_size(self.request) or self.page_size
        total_pages = math.ceil(total_count / page_size) if page_size else 1

        return Response(
            {
                'success': True,
                'message': 'Data retrieved successfully',
                'data': {
                    'results': data,
                    'pagination': {
                        'count': total_count,
                        'page': self.page.number,
                        'page_size': page_size,
                        'total_pages': total_pages,
                        'next': self.get_next_link(),
                        'previous': self.get_previous_link(),
                    },
                },
            }
        )
