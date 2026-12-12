from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.communities.serializers import CommunitySerializer
from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.posts.serializers import PostSerializer
from apps.reels.serializers import ReelSerializer
from apps.search.selectors import (
    get_discovery_data,
    get_recent_searches_queryset,
    normalize_search_query,
    search_communities_queryset,
    search_hashtags_unified,
    search_posts_queryset,
    search_reels_queryset,
    search_users_queryset,
)
from apps.search.serializers import (
    RecentSearchSerializer,
    SaveRecentSearchSerializer,
    SearchHashtagSerializer,
    SearchUserSerializer,
)
from apps.search.services import (
    clear_recent_searches,
    delete_recent_search,
    save_recent_search,
)


class GlobalSearchView(APIView):
    """Unified search across users, posts, reels, communities, and hashtags."""

    permission_classes = [AllowAny]

    @extend_schema(tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        if not query:
            return success_response(
                data={
                    'query': '',
                    'results': {
                        'users': [],
                        'posts': [],
                        'reels': [],
                        'communities': [],
                        'hashtags': [],
                    },
                },
                message='Provide a search query.',
            )

        limit = min(int(request.query_params.get('limit', 5)), 20)
        users = search_users_queryset(query=query, viewer=request.user)[:limit]
        posts = search_posts_queryset(query=query, viewer=request.user)[:limit]
        reels = search_reels_queryset(query=query, viewer=request.user)[:limit]
        communities = search_communities_queryset(query=query, viewer=request.user)[:limit]
        hashtags = search_hashtags_unified(query=query, limit=limit)

        return success_response(
            data={
                'query': query,
                'results': {
                    'users': SearchUserSerializer(users, many=True, context={'request': request}).data,
                    'posts': PostSerializer(posts, many=True).data,
                    'reels': ReelSerializer(reels, many=True).data,
                    'communities': CommunitySerializer(
                        communities, many=True, context={'request': request}
                    ).data,
                    'hashtags': SearchHashtagSerializer(hashtags, many=True).data,
                },
            },
            message='Search results retrieved.',
        )


class UserSearchView(APIView):
    """Paginated user search."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: SearchUserSerializer(many=True)}, tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        queryset = search_users_queryset(query=query, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = SearchUserSerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)


class PostSearchView(APIView):
    """Paginated post search."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: PostSerializer(many=True)}, tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        post_type = request.query_params.get('post_type') or None
        queryset = search_posts_queryset(query=query, viewer=request.user, post_type=post_type)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = PostSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class ReelSearchView(APIView):
    """Paginated reel search."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: ReelSerializer(many=True)}, tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        queryset = search_reels_queryset(query=query, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ReelSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class CommunitySearchView(APIView):
    """Paginated community search."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: CommunitySerializer(many=True)}, tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        category = request.query_params.get('category') or None
        queryset = search_communities_queryset(query=query, viewer=request.user, category=category)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = CommunitySerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)


class HashtagSearchView(APIView):
    """Unified hashtag search across Posts and Reels."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: SearchHashtagSerializer(many=True)}, tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        results = search_hashtags_unified(query=query, limit=30)
        return success_response(
            data={'results': SearchHashtagSerializer(results, many=True).data},
            message='Hashtags retrieved.',
        )


class SearchSuggestionsView(APIView):
    """Lightweight autocomplete suggestions for users, hashtags, and communities."""

    permission_classes = [AllowAny]

    @extend_schema(tags=['Search'])
    def get(self, request):
        query = normalize_search_query(request.query_params.get('q'))
        if not query:
            return success_response(
                data={'users': [], 'hashtags': [], 'communities': []},
                message='No query provided.',
            )

        users = search_users_queryset(query=query, viewer=request.user)[:5]
        hashtags = search_hashtags_unified(query=query, limit=5)
        communities = search_communities_queryset(query=query, viewer=request.user)[:3]

        return success_response(
            data={
                'users': SearchUserSerializer(users, many=True, context={'request': request}).data,
                'hashtags': SearchHashtagSerializer(hashtags, many=True).data,
                'communities': CommunitySerializer(
                    communities, many=True, context={'request': request}
                ).data,
            },
            message='Suggestions retrieved.',
        )


class DiscoveryView(APIView):
    """Explore and Discovery sections (popular posts/reels, trending hashtags, suggested users, communities)."""

    permission_classes = [AllowAny]

    @extend_schema(tags=['Search'])
    def get(self, request):
        limit = min(int(request.query_params.get('limit', 8)), 20)
        data = get_discovery_data(viewer=request.user, limit=limit)
        return success_response(
            data={
                'suggested_users': SearchUserSerializer(
                    data['suggested_users'], many=True, context={'request': request}
                ).data,
                'popular_posts': PostSerializer(data['popular_posts'], many=True).data,
                'popular_reels': ReelSerializer(data['popular_reels'], many=True).data,
                'trending_hashtags': SearchHashtagSerializer(
                    data['trending_hashtags'], many=True
                ).data,
                'recommended_communities': CommunitySerializer(
                    data['recommended_communities'], many=True, context={'request': request}
                ).data,
            },
            message='Discovery feed retrieved.',
        )


class RecentSearchListCreateClearView(APIView):
    """List, save, or clear private recent searches for the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: RecentSearchSerializer(many=True)}, tags=['Search'])
    def get(self, request):
        items = get_recent_searches_queryset(user=request.user)
        return success_response(
            data={'results': RecentSearchSerializer(items, many=True).data},
            message='Recent searches retrieved.',
        )

    @extend_schema(
        request=SaveRecentSearchSerializer,
        responses={201: RecentSearchSerializer},
        tags=['Search'],
    )
    def post(self, request):
        serializer = SaveRecentSearchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        obj = save_recent_search(user=request.user, raw_query=serializer.validated_data['query'])
        return success_response(
            data=RecentSearchSerializer(obj).data,
            message='Recent search saved.',
            status_code=status.HTTP_201_CREATED,
        )

    @extend_schema(tags=['Search'])
    def delete(self, request):
        count = clear_recent_searches(user=request.user)
        return success_response(
            data={'deleted': count},
            message='Recent searches cleared.',
        )


class RecentSearchDeleteView(APIView):
    """Delete a single recent search belonging to the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Search'])
    def delete(self, request, search_id):
        delete_recent_search(search_id=search_id, user=request.user)
        return success_response(message='Recent search deleted.')
