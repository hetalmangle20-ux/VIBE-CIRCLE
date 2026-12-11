from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.profiles.selectors import get_active_profile_by_username, get_or_create_profile
from apps.profiles.serializers import (
    AvatarUploadSerializer,
    CoverUploadSerializer,
    LimitedPrivateProfileSerializer,
    OwnProfileSerializer,
    PublicProfileSerializer,
    UpdateProfileSerializer,
)
from apps.profiles.services import (
    remove_profile_avatar,
    remove_profile_cover,
    update_own_profile,
    upload_profile_avatar,
    upload_profile_cover,
)
from apps.social.selectors import is_blocked_between, is_following


class OwnProfileView(APIView):
    """Retrieve or update the authenticated user's profile."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: OwnProfileSerializer}, tags=['Profiles'])
    def get(self, request):
        profile = get_or_create_profile(request.user)
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Profile retrieved successfully.',
        )

    @extend_schema(
        request=UpdateProfileSerializer,
        responses={200: OwnProfileSerializer},
        tags=['Profiles'],
    )
    def patch(self, request):
        serializer = UpdateProfileSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        profile = update_own_profile(user=request.user, data=serializer.validated_data)
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Profile updated successfully.',
        )


class PublicProfileView(APIView):
    """Retrieve a user's public profile by username."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: PublicProfileSerializer}, tags=['Profiles'])
    def get(self, request, username: str):
        profile = get_active_profile_by_username(username)
        if profile is None or is_blocked_between(request.user, profile.user):
            raise NotFound('User profile not found.')

        if request.user.is_authenticated and profile.user_id == request.user.id:
            return success_response(
                data=OwnProfileSerializer(profile).data,
                message='Profile retrieved successfully.',
            )

        if profile.is_private and not is_following(request.user, profile.user):
            return success_response(
                data=LimitedPrivateProfileSerializer(profile).data,
                message='Private profile retrieved successfully.',
            )

        return success_response(
            data=PublicProfileSerializer(profile).data,
            message='Profile retrieved successfully.',
        )


class AvatarUploadView(APIView):
    """Upload or remove the authenticated user's profile avatar."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=AvatarUploadSerializer,
        responses={200: OwnProfileSerializer},
        tags=['Profiles'],
    )
    def post(self, request):
        serializer = AvatarUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = upload_profile_avatar(
            user=request.user,
            uploaded_file=serializer.validated_data['avatar'],
        )
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Profile avatar uploaded successfully.',
        )

    @extend_schema(responses={200: OwnProfileSerializer}, tags=['Profiles'])
    def delete(self, request):
        profile = remove_profile_avatar(user=request.user)
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Profile avatar removed successfully.',
        )


class CoverUploadView(APIView):
    """Upload or remove the authenticated user's profile cover image."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        request=CoverUploadSerializer,
        responses={200: OwnProfileSerializer},
        tags=['Profiles'],
    )
    def post(self, request):
        serializer = CoverUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = upload_profile_cover(
            user=request.user,
            uploaded_file=serializer.validated_data['cover'],
        )
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Cover image uploaded successfully.',
        )

    @extend_schema(responses={200: OwnProfileSerializer}, tags=['Profiles'])
    def delete(self, request):
        profile = remove_profile_cover(user=request.user)
        return success_response(
            data=OwnProfileSerializer(profile).data,
            message='Cover image removed successfully.',
        )
