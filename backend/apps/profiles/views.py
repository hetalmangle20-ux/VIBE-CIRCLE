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


class CreatorAnalyticsView(APIView):
    """Return period-accurate creator analytics from timestamped interaction events."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Profiles'])
    def get(self, request):
        from datetime import timedelta
        from django.utils import timezone
        from apps.posts.models import Post, PostComment, PostLike, PostSave, PostShare
        from apps.reels.models import Reel, ReelComment, ReelLike, ReelSave, ReelShare, ReelView
        from apps.social.models import Follow

        range_key = request.query_params.get('range', '7d')
        days_map = {'7d': 7, '30d': 30, '90d': 90}
        days = days_map.get(range_key, 7)
        if range_key not in days_map:
            range_key = '7d'

        now = timezone.now()
        since = now - timedelta(days=days)

        profile = get_or_create_profile(request.user)

        # Period-based timestamped events
        followers_gained = Follow.objects.filter(
            following=request.user, created_at__gte=since
        ).count()
        posts_created = Post.objects.filter(
            user=request.user, is_deleted=False, created_at__gte=since
        ).count()
        reels_created = Reel.objects.filter(
            user=request.user, is_deleted=False, created_at__gte=since
        ).count()

        post_like_ts = list(
            PostLike.objects.filter(post__user=request.user, created_at__gte=since).values_list(
                'created_at', flat=True
            )
        )
        post_comment_ts = list(
            PostComment.objects.filter(
                post__user=request.user, is_deleted=False, created_at__gte=since
            ).values_list('created_at', flat=True)
        )
        post_share_ts = list(
            PostShare.objects.filter(post__user=request.user, created_at__gte=since).values_list(
                'created_at', flat=True
            )
        )
        post_save_count = PostSave.objects.filter(
            post__user=request.user, created_at__gte=since
        ).count()

        reel_like_ts = list(
            ReelLike.objects.filter(reel__user=request.user, created_at__gte=since).values_list(
                'created_at', flat=True
            )
        )
        reel_comment_ts = list(
            ReelComment.objects.filter(
                reel__user=request.user, is_deleted=False, created_at__gte=since
            ).values_list('created_at', flat=True)
        )
        reel_share_ts = list(
            ReelShare.objects.filter(reel__user=request.user, created_at__gte=since).values_list(
                'created_at', flat=True
            )
        )
        reel_save_count = ReelSave.objects.filter(
            reel__user=request.user, created_at__gte=since
        ).count()
        reel_view_ts = list(
            ReelView.objects.filter(reel__user=request.user, created_at__gte=since).values_list(
                'created_at', flat=True
            )
        )

        total_likes = len(post_like_ts) + len(reel_like_ts)
        total_comments = len(post_comment_ts) + len(reel_comment_ts)
        total_shares = len(post_share_ts) + len(reel_share_ts)
        total_saves = post_save_count + reel_save_count
        total_reel_views = len(reel_view_ts)
        total_interactions = total_likes + total_comments + total_shares + total_saves
        engagement_rate = (
            round((total_interactions / total_reel_views) * 100, 2)
            if total_reel_views > 0
            else None
        )

        all_engagement_ts = (
            post_like_ts
            + post_comment_ts
            + post_share_ts
            + reel_like_ts
            + reel_comment_ts
            + reel_share_ts
        )

        bucket_count = 7 if days == 7 else 4 if days == 30 else 3
        bucket_days = days / bucket_count
        series = []
        for idx in range(bucket_count):
            b_start = since + timedelta(days=idx * bucket_days)
            b_end = since + timedelta(days=(idx + 1) * bucket_days)
            b_views = sum(1 for ts in reel_view_ts if b_start <= ts < b_end)
            b_eng = sum(1 for ts in all_engagement_ts if b_start <= ts < b_end)
            series.append(
                {
                    'label': b_start.strftime('%b %d'),
                    'views': b_views,
                    'engagement': b_eng,
                }
            )

        # Lifetime top content (explicitly labeled as lifetime totals on each item)
        all_posts = list(
            Post.objects.filter(user=request.user, is_deleted=False).order_by(
                '-likes_count', '-comments_count'
            )[:10]
        )
        all_reels = list(
            Reel.objects.filter(user=request.user, is_deleted=False).order_by(
                '-likes_count', '-views_count'
            )[:10]
        )

        top_items = []
        for p in all_posts:
            eng = p.likes_count + p.comments_count + p.shares_count
            top_items.append(
                {
                    'id': str(p.id),
                    'title': (p.content[:50] + '...') if len(p.content) > 50 else (p.content or 'Post'),
                    'type': 'Post',
                    'views': None,
                    'likes': p.likes_count,
                    'comments': p.comments_count,
                    'shares': p.shares_count,
                    'engagement': eng,
                }
            )
        for r in all_reels:
            eng = r.likes_count + r.comments_count + r.shares_count
            top_items.append(
                {
                    'id': str(r.id),
                    'title': r.title or (r.caption[:50] if r.caption else 'Reel'),
                    'type': 'Reel',
                    'views': r.views_count,
                    'likes': r.likes_count,
                    'comments': r.comments_count,
                    'shares': r.shares_count,
                    'engagement': eng,
                }
            )
        top_items.sort(key=lambda item: item['engagement'], reverse=True)

        return success_response(
            data={
                'range': range_key,
                'followers_count': profile.followers_count,
                'followers_gained': followers_gained,
                'posts_count': posts_created,
                'reels_count': reels_created,
                'total_likes': total_likes,
                'total_comments': total_comments,
                'total_shares': total_shares,
                'total_saves': total_saves,
                'total_reel_views': total_reel_views,
                'engagement_rate': engagement_rate,
                'profile_views': None,
                'post_reach': None,
                'series': series,
                'top_content': top_items[:10],
            },
            message='Creator analytics retrieved successfully.',
        )
