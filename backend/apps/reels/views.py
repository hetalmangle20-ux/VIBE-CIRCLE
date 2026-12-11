from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.reels.filters import ReelFilter
from apps.reels.models import ReelComment
from apps.reels.pagination import ReelFeedCursorPagination
from apps.reels.selectors import (
    get_accessible_reel_or_404,
    get_reel_comments_queryset,
    get_reels_feed_queryset,
    get_saved_reels_queryset,
    get_user_reels_queryset,
)
from apps.reels.serializers import (
    CreateReelCommentSerializer,
    CreateReelSerializer,
    RecordReelViewSerializer,
    ReelCommentSerializer,
    ReelSerializer,
    UpdateReelSerializer,
)
from apps.reels.services import (
    add_reel_comment,
    build_viewer_key,
    create_reel,
    delete_reel,
    delete_reel_comment,
    like_reel,
    record_reel_share,
    record_reel_view,
    save_reel,
    unlike_reel,
    unsave_reel,
    update_reel,
)


class ReelFeedView(APIView):
    """Cursor-paginated Reels discovery feed."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: ReelSerializer(many=True)}, tags=['Reels'])
    def get(self, request):
        tab = request.query_params.get('tab', 'for_you')
        queryset = get_reels_feed_queryset(viewer=request.user, tab=tab)
        filtered = ReelFilter(request.query_params, queryset=queryset).qs
        paginator = ReelFeedCursorPagination()
        page = paginator.paginate_queryset(filtered, request)
        serializer = ReelSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class ReelCreateView(APIView):
    """Upload and publish a new Reel."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=CreateReelSerializer,
        responses={201: ReelSerializer},
        tags=['Reels'],
    )
    def post(self, request):
        serializer = CreateReelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        reel = create_reel(
            user=request.user,
            video_file=data['video_file'],
            thumbnail_file=data.get('thumbnail'),
            title=data.get('title', ''),
            caption=data.get('caption', ''),
            audio_track=data.get('audio_track', ''),
            duration=data.get('duration', 0),
            aspect_ratio=data.get('aspect_ratio', '9:16'),
            visibility=data.get('visibility', 'public'),
            allow_comments=data.get('allow_comments', True),
        )
        return success_response(
            data=ReelSerializer(reel).data,
            message='Reel uploaded successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class ReelDetailView(APIView):
    """Retrieve, update, or delete a specific Reel."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: ReelSerializer}, tags=['Reels'])
    def get(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        return success_response(
            data=ReelSerializer(reel).data,
            message='Reel retrieved successfully.',
        )

    @extend_schema(
        request=UpdateReelSerializer,
        responses={200: ReelSerializer},
        tags=['Reels'],
    )
    def patch(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        serializer = UpdateReelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_reel(reel=reel, actor=request.user, data=serializer.validated_data)
        updated = get_accessible_reel_or_404(reel_id=updated.id, viewer=request.user)
        return success_response(
            data=ReelSerializer(updated).data,
            message='Reel updated successfully.',
        )

    @extend_schema(tags=['Reels'])
    def delete(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        delete_reel(reel=reel, actor=request.user)
        return success_response(message='Reel deleted successfully.')


class ReelLikeView(APIView):
    """Like or unlike a Reel."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Reels'])
    def post(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        like_reel(reel=reel, user=request.user)
        reel.refresh_from_db(fields=['likes_count'])
        return success_response(
            data={'liked': True, 'likes_count': reel.likes_count},
            message='Reel liked.',
        )

    @extend_schema(tags=['Reels'])
    def delete(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        unlike_reel(reel=reel, user=request.user)
        reel.refresh_from_db(fields=['likes_count'])
        return success_response(
            data={'liked': False, 'likes_count': reel.likes_count},
            message='Reel unliked.',
        )


class ReelSaveView(APIView):
    """Bookmark or unbookmark a Reel."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Reels'])
    def post(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        save_reel(reel=reel, user=request.user)
        reel.refresh_from_db(fields=['saves_count'])
        return success_response(
            data={'bookmarked': True, 'saves_count': reel.saves_count},
            message='Reel saved.',
        )

    @extend_schema(tags=['Reels'])
    def delete(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        unsave_reel(reel=reel, user=request.user)
        reel.refresh_from_db(fields=['saves_count'])
        return success_response(
            data={'bookmarked': False, 'saves_count': reel.saves_count},
            message='Reel removed from saved.',
        )


class ReelShareView(APIView):
    """Record a Reel share event."""

    permission_classes = [AllowAny]

    @extend_schema(tags=['Reels'])
    def post(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        shares_count = record_reel_share(reel=reel, user=request.user)
        return success_response(
            data={'shares_count': shares_count},
            message='Reel share recorded.',
        )


class ReelViewTrackView(APIView):
    """Record a deduplicated Reel view."""

    permission_classes = [AllowAny]

    @extend_schema(request=RecordReelViewSerializer, tags=['Reels'])
    def post(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        serializer = RecordReelViewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        counted = record_reel_view(
            reel=reel,
            viewer_key=build_viewer_key(request),
            user=request.user,
            watch_duration=serializer.validated_data.get('watch_duration', 0),
        )
        reel.refresh_from_db(fields=['views_count'])
        return success_response(
            data={'counted': counted, 'views_count': reel.views_count},
            message='View recorded.' if counted else 'View deduplicated.',
        )


class ReelCommentsView(APIView):
    """List comments on a Reel or post a new comment/reply."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: ReelCommentSerializer(many=True)}, tags=['Reels'])
    def get(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        queryset = get_reel_comments_queryset(reel=reel)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ReelCommentSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreateReelCommentSerializer,
        responses={201: ReelCommentSerializer},
        tags=['Reels'],
    )
    def post(self, request, reel_id):
        reel = get_accessible_reel_or_404(reel_id=reel_id, viewer=request.user)
        serializer = CreateReelCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = add_reel_comment(
            reel=reel,
            user=request.user,
            content=serializer.validated_data['content'],
            parent_comment_id=serializer.validated_data.get('parent_comment'),
        )
        return success_response(
            data=ReelCommentSerializer(comment).data,
            message='Comment posted.',
            status_code=status.HTTP_201_CREATED,
        )


class ReelCommentDeleteView(APIView):
    """Delete a reel comment (comment author or reel owner)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Reels'])
    def delete(self, request, comment_id):
        comment = ReelComment.objects.select_related('reel').filter(
            id=comment_id,
            is_deleted=False,
        ).first()
        if comment is None:
            raise NotFound('Comment not found.')
        delete_reel_comment(comment=comment, actor=request.user)
        return success_response(message='Comment deleted.')


class SavedReelsListView(APIView):
    """List reels bookmarked by the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ReelSerializer(many=True)}, tags=['Reels'])
    def get(self, request):
        queryset = get_saved_reels_queryset(user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ReelSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class UserReelsListView(APIView):
    """List reels published by a specific user (respecting profile privacy)."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: ReelSerializer(many=True)}, tags=['Reels'])
    def get(self, request, username: str):
        queryset = get_user_reels_queryset(username=username, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ReelSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)
