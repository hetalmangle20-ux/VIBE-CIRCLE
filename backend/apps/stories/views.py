from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.stories.selectors import (
    get_accessible_story_or_404,
    get_grouped_stories_feed,
    get_story_viewers_queryset,
    get_user_active_stories,
    get_user_highlights_queryset,
)
from apps.stories.serializers import (
    CreateHighlightSerializer,
    CreateStoryReactionSerializer,
    CreateStoryReplySerializer,
    CreateStorySerializer,
    StoryGroupSerializer,
    StoryHighlightSerializer,
    StoryReactionSerializer,
    StoryReplySerializer,
    StorySerializer,
    StoryViewerSerializer,
)
from apps.stories.services import (
    create_highlight,
    create_story,
    delete_story,
    react_to_story,
    record_story_view,
    reply_to_story,
)


class StoriesFeedView(APIView):
    """Active stories tray grouped by user, excluding expired stories."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: StoryGroupSerializer(many=True)}, tags=['Stories'])
    def get(self, request):
        groups = get_grouped_stories_feed(viewer=request.user)
        serializer = StoryGroupSerializer(groups, many=True)
        return success_response(
            data={'results': serializer.data},
            message='Active stories retrieved successfully.',
        )


class StoryCreateView(APIView):
    """Upload a new 24-hour story."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=CreateStorySerializer,
        responses={201: StorySerializer},
        tags=['Stories'],
    )
    def post(self, request):
        serializer = CreateStorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        story = create_story(
            user=request.user,
            media_file=data['media_file'],
            caption=data.get('caption', ''),
            visibility=data.get('visibility', 'public'),
            allow_replies=data.get('allow_replies', True),
        )
        return success_response(
            data=StorySerializer(story).data,
            message='Story published successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class StoryDetailView(APIView):
    """Retrieve or delete an active story."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: StorySerializer}, tags=['Stories'])
    def get(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        return success_response(
            data=StorySerializer(story).data,
            message='Story retrieved successfully.',
        )

    @extend_schema(tags=['Stories'])
    def delete(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        delete_story(story=story, actor=request.user)
        return success_response(message='Story deleted successfully.')


class UserStoriesView(APIView):
    """Retrieve active stories for a specific user."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: StorySerializer(many=True)}, tags=['Stories'])
    def get(self, request, username: str):
        queryset = get_user_active_stories(username=username, viewer=request.user)
        serializer = StorySerializer(queryset, many=True)
        return success_response(
            data={'results': serializer.data},
            message='User stories retrieved successfully.',
        )


class StoryViewTrackView(APIView):
    """Record a unique story view for the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Stories'])
    def post(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        counted = record_story_view(story=story, viewer=request.user)
        story.refresh_from_db(fields=['views_count'])
        return success_response(
            data={'counted': counted, 'views_count': story.views_count},
            message='Story view recorded.',
        )


class StoryViewersListView(APIView):
    """List viewers of a story (strictly owner-only)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: StoryViewerSerializer(many=True)}, tags=['Stories'])
    def get(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        queryset = get_story_viewers_queryset(story=story, actor=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = StoryViewerSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class StoryReactionView(APIView):
    """React to an active story with an emoji."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=CreateStoryReactionSerializer,
        responses={200: StoryReactionSerializer},
        tags=['Stories'],
    )
    def post(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        serializer = CreateStoryReactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reaction = react_to_story(
            story=story,
            user=request.user,
            emoji=serializer.validated_data['emoji'],
        )
        return success_response(
            data=StoryReactionSerializer(reaction).data,
            message='Story reaction saved.',
        )


class StoryReplyView(APIView):
    """Reply to an active story."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=CreateStoryReplySerializer,
        responses={201: StoryReplySerializer},
        tags=['Stories'],
    )
    def post(self, request, story_id):
        story = get_accessible_story_or_404(story_id=story_id, viewer=request.user)
        serializer = CreateStoryReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reply = reply_to_story(
            story=story,
            user=request.user,
            content=serializer.validated_data['content'],
        )
        return success_response(
            data=StoryReplySerializer(reply).data,
            message='Story reply sent.',
            status_code=status.HTTP_201_CREATED,
        )


class StoryHighlightsView(APIView):
    """List own highlights (or ?username=) or create a new highlight."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: StoryHighlightSerializer(many=True)}, tags=['Stories'])
    def get(self, request):
        username = request.query_params.get('username')
        if not username:
            if not request.user.is_authenticated:
                return success_response(data={'results': []}, message='No highlights.')
            username = request.user.username

        queryset = get_user_highlights_queryset(username=username, viewer=request.user)
        serializer = StoryHighlightSerializer(queryset, many=True)
        return success_response(
            data={'results': serializer.data},
            message='Highlights retrieved successfully.',
        )

    @extend_schema(
        request=CreateHighlightSerializer,
        responses={201: StoryHighlightSerializer},
        tags=['Stories'],
    )
    def post(self, request):
        serializer = CreateHighlightSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        highlight = create_highlight(
            user=request.user,
            title=serializer.validated_data['title'],
            story_ids=serializer.validated_data['story_ids'],
            cover_image=serializer.validated_data.get('cover_image', ''),
        )
        return success_response(
            data=StoryHighlightSerializer(highlight).data,
            message='Highlight created successfully.',
            status_code=status.HTTP_201_CREATED,
        )
