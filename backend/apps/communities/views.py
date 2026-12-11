from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.communities.filters import CommunityFilter
from apps.communities.models import CommunityMember
from apps.communities.permissions import get_active_member
from apps.communities.selectors import (
    get_communities_queryset,
    get_community_by_slug_or_404,
    get_community_for_action_or_404,
    get_community_members_queryset,
    get_community_posts_queryset,
    get_pending_join_requests_queryset,
)
from apps.communities.serializers import (
    CommunityJoinRequestSerializer,
    CommunityMediaUploadSerializer,
    CommunityMemberSerializer,
    CommunitySerializer,
    CreateCommunitySerializer,
    UpdateCommunitySerializer,
    UpdateMemberRoleSerializer,
)
from apps.communities.services import (
    approve_join_request,
    create_community,
    create_community_post,
    deactivate_community,
    join_community,
    leave_community,
    reject_join_request,
    remove_or_ban_member,
    update_community,
    update_member_role,
    upload_community_media,
)
from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.posts.pagination import PostFeedCursorPagination
from apps.posts.selectors import get_accessible_post_or_404
from apps.posts.serializers import CreatePostSerializer, PostSerializer


class CommunityListCreateView(APIView):
    """List discoverable communities or create a new community."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: CommunitySerializer(many=True)}, tags=['Communities'])
    def get(self, request):
        search = request.query_params.get('search') or None
        queryset = get_communities_queryset(viewer=request.user, search=search)
        filtered = CommunityFilter(request.query_params, queryset=queryset).qs
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(filtered, request)
        serializer = CommunitySerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreateCommunitySerializer,
        responses={201: CommunitySerializer},
        tags=['Communities'],
    )
    def post(self, request):
        serializer = CreateCommunitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        community = create_community(owner=request.user, **serializer.validated_data)
        return success_response(
            data=CommunitySerializer(community, context={'request': request}).data,
            message='Community created successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class CommunityDetailView(APIView):
    """Retrieve, update, or deactivate a community by slug."""

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: CommunitySerializer}, tags=['Communities'])
    def get(self, request, slug: str):
        community = get_community_by_slug_or_404(slug=slug, viewer=request.user)
        return success_response(
            data=CommunitySerializer(community, context={'request': request}).data,
            message='Community retrieved successfully.',
        )

    @extend_schema(
        request=UpdateCommunitySerializer,
        responses={200: CommunitySerializer},
        tags=['Communities'],
    )
    def patch(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        serializer = UpdateCommunitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_community(
            community=community,
            actor=request.user,
            data=serializer.validated_data,
        )
        return success_response(
            data=CommunitySerializer(updated, context={'request': request}).data,
            message='Community updated successfully.',
        )

    @extend_schema(tags=['Communities'])
    def delete(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        deactivate_community(community=community, actor=request.user)
        return success_response(message='Community deactivated successfully.')


class CommunityMediaUploadView(APIView):
    """Upload community avatar and/or cover image."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=CommunityMediaUploadSerializer,
        responses={200: CommunitySerializer},
        tags=['Communities'],
    )
    def post(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        serializer = CommunityMediaUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = upload_community_media(
            community=community,
            actor=request.user,
            avatar=serializer.validated_data.get('avatar'),
            cover_image=serializer.validated_data.get('cover_image'),
        )
        return success_response(
            data=CommunitySerializer(updated, context={'request': request}).data,
            message='Community media updated successfully.',
        )


class CommunityJoinView(APIView):
    """Join a public community or request to join a private community."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Communities'])
    def post(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        result = join_community(community=community, user=request.user)
        msg = 'Join request submitted.' if result['status'] == 'pending' else 'Joined community.'
        return success_response(data=result, message=msg)


class CommunityLeaveView(APIView):
    """Leave a community."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Communities'])
    def post(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        leave_community(community=community, user=request.user)
        return success_response(message='Left community successfully.')


class CommunityMembersListView(APIView):
    """List active members of a community."""

    def get_permissions(self):
        return [AllowAny()]

    @extend_schema(responses={200: CommunityMemberSerializer(many=True)}, tags=['Communities'])
    def get(self, request, slug: str):
        community = get_community_by_slug_or_404(slug=slug, viewer=request.user)
        queryset = get_community_members_queryset(community=community)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = CommunityMemberSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class CommunityRequestsListView(APIView):
    """List pending join requests for a private community (moderator/admin/owner)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: CommunityJoinRequestSerializer(many=True)}, tags=['Communities'])
    def get(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        member = get_active_member(community, request.user)
        if not member or member.role not in (
            CommunityMember.ROLE_OWNER,
            CommunityMember.ROLE_ADMIN,
            CommunityMember.ROLE_MODERATOR,
        ):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Moderator, admin, or owner role is required.')

        queryset = get_pending_join_requests_queryset(community=community)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = CommunityJoinRequestSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class CommunityRequestApproveView(APIView):
    """Approve a pending join request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: CommunityJoinRequestSerializer}, tags=['Communities'])
    def post(self, request, slug: str, request_id):
        community = get_community_for_action_or_404(slug=slug)
        req = approve_join_request(community=community, request_id=request_id, actor=request.user)
        return success_response(
            data=CommunityJoinRequestSerializer(req).data,
            message='Join request approved.',
        )


class CommunityRequestRejectView(APIView):
    """Reject a pending join request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: CommunityJoinRequestSerializer}, tags=['Communities'])
    def post(self, request, slug: str, request_id):
        community = get_community_for_action_or_404(slug=slug)
        req = reject_join_request(community=community, request_id=request_id, actor=request.user)
        return success_response(
            data=CommunityJoinRequestSerializer(req).data,
            message='Join request rejected.',
        )


class CommunityMemberRemoveView(APIView):
    """Remove a member from a community (moderator/admin/owner)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Communities'])
    def post(self, request, slug: str, user_id):
        community = get_community_for_action_or_404(slug=slug)
        remove_or_ban_member(community=community, actor=request.user, target_user_id=user_id, ban=False)
        return success_response(message='Member removed successfully.')


class CommunityMemberBanView(APIView):
    """Ban a member from a community (moderator/admin/owner)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Communities'])
    def post(self, request, slug: str, user_id):
        community = get_community_for_action_or_404(slug=slug)
        remove_or_ban_member(community=community, actor=request.user, target_user_id=user_id, ban=True)
        return success_response(message='Member banned successfully.')


class CommunityMemberRoleView(APIView):
    """Update a member's role (owner only)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=UpdateMemberRoleSerializer,
        responses={200: CommunityMemberSerializer},
        tags=['Communities'],
    )
    def post(self, request, slug: str, user_id):
        community = get_community_for_action_or_404(slug=slug)
        serializer = UpdateMemberRoleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = update_member_role(
            community=community,
            actor=request.user,
            target_user_id=user_id,
            new_role=serializer.validated_data['role'],
        )
        return success_response(
            data=CommunityMemberSerializer(member).data,
            message='Member role updated.',
        )


class CommunityPostsView(APIView):
    """List community posts or publish a new post inside the community."""

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    @extend_schema(responses={200: PostSerializer(many=True)}, tags=['Communities'])
    def get(self, request, slug: str):
        community = get_community_by_slug_or_404(slug=slug, viewer=request.user)
        queryset = get_community_posts_queryset(community=community, viewer=request.user)
        paginator = PostFeedCursorPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = PostSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreatePostSerializer,
        responses={201: PostSerializer},
        tags=['Communities'],
    )
    def post(self, request, slug: str):
        community = get_community_for_action_or_404(slug=slug)
        serializer = CreatePostSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        files = request.FILES.getlist('media') or data.get('media', [])
        post = create_community_post(
            community=community,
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
            message='Community post published.',
            status_code=status.HTTP_201_CREATED,
        )
