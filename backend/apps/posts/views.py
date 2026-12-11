from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.posts.filters import PostFilter
from apps.posts.models import PostComment
from apps.posts.pagination import PostFeedCursorPagination
from apps.posts.selectors import (
    get_accessible_post_or_404,
    get_post_comments_queryset,
    get_posts_feed_queryset,
    get_saved_posts_queryset,
    get_user_posts_queryset,
)
from apps.posts.serializers import (
    CreatePostCommentSerializer,
    CreatePostSerializer,
    EditPostCommentSerializer,
    PostCommentSerializer,
    PostSerializer,
    UpdatePostSerializer,
)
from apps.posts.services import (
    add_post_comment,
    create_post,
    delete_post,
    delete_post_comment,
    edit_post_comment,
    like_post,
    record_post_share,
    save_post,
    unlike_post,
    unsave_post,
    update_post,
)


class PostFeedView(APIView):
    """Cursor-paginated Home Feed supporting For You and Following tabs."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: PostSerializer(many=True)}, tags=['Posts'])
    def get(self, request):
        tab = request.query_params.get('tab', 'for_you')
        queryset = get_posts_feed_queryset(viewer=request.user, tab=tab)
        filtered = PostFilter(request.query_params, queryset=queryset).qs
        paginator = PostFeedCursorPagination()
        page = paginator.paginate_queryset(filtered, request)
        serializer = PostSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class PostCreateView(APIView):
    """Create a text, image, video, or multi-media post."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        request=CreatePostSerializer,
        responses={201: PostSerializer},
        tags=['Posts'],
    )
    def post(self, request):
        serializer = CreatePostSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        files = request.FILES.getlist('media') or data.get('media', [])
        post = create_post(
            user=request.user,
            content=data.get('content', ''),
            media_files=files,
            location=data.get('location', ''),
            visibility=data.get('visibility', 'public'),
            allow_comments=data.get('allow_comments', True),
            hashtags_input=data.get('hashtags_input', ''),
        )
        post = get_accessible_post_or_404(post_id=post.id, viewer=request.user)
        return success_response(
            data=PostSerializer(post).data,
            message='Post published successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class PostDetailView(APIView):
    """Retrieve, update, or delete a specific post."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: PostSerializer}, tags=['Posts'])
    def get(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        return success_response(
            data=PostSerializer(post).data,
            message='Post retrieved successfully.',
        )

    @extend_schema(
        request=UpdatePostSerializer,
        responses={200: PostSerializer},
        tags=['Posts'],
    )
    def patch(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        serializer = UpdatePostSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_post(post=post, actor=request.user, data=serializer.validated_data)
        updated = get_accessible_post_or_404(post_id=updated.id, viewer=request.user)
        return success_response(
            data=PostSerializer(updated).data,
            message='Post updated successfully.',
        )

    @extend_schema(tags=['Posts'])
    def delete(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        delete_post(post=post, actor=request.user)
        return success_response(message='Post deleted successfully.')


class UserPostsListView(APIView):
    """List posts published by a specific user (respecting profile privacy)."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: PostSerializer(many=True)}, tags=['Posts'])
    def get(self, request, username: str):
        queryset = get_user_posts_queryset(username=username, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = PostSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class SavedPostsListView(APIView):
    """List posts bookmarked by the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: PostSerializer(many=True)}, tags=['Posts'])
    def get(self, request):
        queryset = get_saved_posts_queryset(user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = PostSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class PostLikeView(APIView):
    """Like or unlike a post."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Posts'])
    def post(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        like_post(post=post, user=request.user)
        post.refresh_from_db(fields=['likes_count'])
        return success_response(
            data={'liked': True, 'likes_count': post.likes_count},
            message='Post liked.',
        )

    @extend_schema(tags=['Posts'])
    def delete(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        unlike_post(post=post, user=request.user)
        post.refresh_from_db(fields=['likes_count'])
        return success_response(
            data={'liked': False, 'likes_count': post.likes_count},
            message='Post unliked.',
        )


class PostSaveView(APIView):
    """Bookmark or unbookmark a post."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Posts'])
    def post(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        save_post(post=post, user=request.user)
        post.refresh_from_db(fields=['saves_count'])
        return success_response(
            data={'bookmarked': True, 'saves_count': post.saves_count},
            message='Post saved.',
        )

    @extend_schema(tags=['Posts'])
    def delete(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        unsave_post(post=post, user=request.user)
        post.refresh_from_db(fields=['saves_count'])
        return success_response(
            data={'bookmarked': False, 'saves_count': post.saves_count},
            message='Post removed from saved.',
        )


class PostShareView(APIView):
    """Record a post share event."""

    permission_classes = [AllowAny]

    @extend_schema(tags=['Posts'])
    def post(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        shares_count = record_post_share(post=post, user=request.user)
        return success_response(
            data={'shares_count': shares_count},
            message='Post share recorded.',
        )


class PostCommentsView(APIView):
    """List comments on a post or add a new comment/reply."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: PostCommentSerializer(many=True)}, tags=['Posts'])
    def get(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        queryset = get_post_comments_queryset(post=post)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = PostCommentSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreatePostCommentSerializer,
        responses={201: PostCommentSerializer},
        tags=['Posts'],
    )
    def post(self, request, post_id):
        post = get_accessible_post_or_404(post_id=post_id, viewer=request.user)
        serializer = CreatePostCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = add_post_comment(
            post=post,
            user=request.user,
            content=serializer.validated_data['content'],
            parent_comment_id=serializer.validated_data.get('parent_comment'),
        )
        return success_response(
            data=PostCommentSerializer(comment).data,
            message='Comment posted.',
            status_code=status.HTTP_201_CREATED,
        )


class PostCommentDetailView(APIView):
    """Edit own comment or delete comment (author or post owner)."""

    permission_classes = [IsAuthenticated]

    def _get_comment_or_404(self, comment_id) -> PostComment:
        comment = PostComment.objects.select_related('post').filter(
            id=comment_id,
            is_deleted=False,
        ).first()
        if comment is None:
            raise NotFound('Comment not found.')
        return comment

    @extend_schema(
        request=EditPostCommentSerializer,
        responses={200: PostCommentSerializer},
        tags=['Posts'],
    )
    def patch(self, request, comment_id):
        comment = self._get_comment_or_404(comment_id)
        serializer = EditPostCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = edit_post_comment(
            comment=comment,
            actor=request.user,
            content=serializer.validated_data['content'],
        )
        return success_response(
            data=PostCommentSerializer(updated).data,
            message='Comment updated.',
        )

    @extend_schema(tags=['Posts'])
    def delete(self, request, comment_id):
        comment = self._get_comment_or_404(comment_id)
        delete_post_comment(comment=comment, actor=request.user)
        return success_response(message='Comment deleted.')
