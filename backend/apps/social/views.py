from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.social.selectors import (
    get_blocked_users_queryset,
    get_follow_status,
    get_followers_queryset,
    get_following_queryset,
    get_pending_follow_requests,
    get_suggested_users_queryset,
)
from apps.social.serializers import (
    BlockedUserSerializer,
    FollowRequestSerializer,
    FollowerListSerializer,
    FollowingListSerializer,
    SocialUserSerializer,
)
from apps.social.services import (
    accept_follow_request,
    block_user,
    cancel_follow_request,
    follow_user,
    reject_follow_request,
    unblock_user,
    unfollow_user,
)

User = get_user_model()


def _get_active_user_or_404(user_id):
    user = User.objects.select_related('profile').filter(id=user_id, is_active=True).first()
    if user is None:
        raise NotFound('User not found.')
    return user


class FollowToggleView(APIView):
    """Follow (or request to follow) and unfollow a user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Social'])
    def post(self, request, user_id):
        result = follow_user(follower=request.user, target_user_id=user_id)
        msg = 'Follow request sent.' if result['status'] == 'requested' else 'Followed user.'
        return success_response(data=result, message=msg)

    @extend_schema(tags=['Social'])
    def delete(self, request, user_id):
        result = unfollow_user(follower=request.user, target_user_id=user_id)
        return success_response(data=result, message='Unfollowed user.')


class FollowStatusView(APIView):
    """Retrieve relationship status between authenticated user and target user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Social'])
    def get(self, request, user_id):
        target = _get_active_user_or_404(user_id)
        data = get_follow_status(viewer=request.user, target_user=target)
        return success_response(data=data, message='Relationship status retrieved.')


class FollowersListView(APIView):
    """List a user's followers (paginated)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: FollowerListSerializer(many=True)}, tags=['Social'])
    def get(self, request, user_id):
        target = _get_active_user_or_404(user_id)
        queryset = get_followers_queryset(target_user=target, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = FollowerListSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class FollowingListView(APIView):
    """List accounts a user follows (paginated)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: FollowingListSerializer(many=True)}, tags=['Social'])
    def get(self, request, user_id):
        target = _get_active_user_or_404(user_id)
        queryset = get_following_queryset(target_user=target, viewer=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = FollowingListSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class FollowRequestsListView(APIView):
    """List pending incoming or outgoing follow requests."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: FollowRequestSerializer(many=True)}, tags=['Social'])
    def get(self, request):
        direction = request.query_params.get('direction', 'incoming')
        queryset = get_pending_follow_requests(user=request.user, direction=direction)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = FollowRequestSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class FollowRequestAcceptView(APIView):
    """Accept a pending incoming follow request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: FollowRequestSerializer}, tags=['Social'])
    def post(self, request, request_id):
        req = accept_follow_request(request_id=request_id, actor=request.user)
        return success_response(
            data=FollowRequestSerializer(req).data,
            message='Follow request accepted.',
        )


class FollowRequestRejectView(APIView):
    """Reject a pending incoming follow request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: FollowRequestSerializer}, tags=['Social'])
    def post(self, request, request_id):
        req = reject_follow_request(request_id=request_id, actor=request.user)
        return success_response(
            data=FollowRequestSerializer(req).data,
            message='Follow request rejected.',
        )


class FollowRequestCancelView(APIView):
    """Cancel a pending outgoing follow request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Social'])
    def delete(self, request, request_id):
        req = cancel_follow_request(request_id=request_id, actor=request.user)
        return success_response(
            data=FollowRequestSerializer(req).data,
            message='Follow request cancelled.',
        )


class UserBlockView(APIView):
    """Block or unblock a user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Social'])
    def post(self, request, user_id):
        block_user(blocker=request.user, target_user_id=user_id)
        return success_response(data={'blocked': True}, message='User blocked.')

    @extend_schema(tags=['Social'])
    def delete(self, request, user_id):
        unblock_user(blocker=request.user, target_user_id=user_id)
        return success_response(data={'blocked': False}, message='User unblocked.')


class BlockedUsersListView(APIView):
    """List users blocked by the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: BlockedUserSerializer(many=True)}, tags=['Social'])
    def get(self, request):
        queryset = get_blocked_users_queryset(user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = BlockedUserSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class SuggestedUsersView(APIView):
    """List suggested creators to follow."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: SocialUserSerializer(many=True)}, tags=['Social'])
    def get(self, request):
        queryset = get_suggested_users_queryset(user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = SocialUserSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)
