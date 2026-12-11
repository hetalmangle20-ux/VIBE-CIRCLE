from django.contrib.auth import get_user_model
from django.db.models import BooleanField, Exists, OuterRef, Q, Value
from rest_framework.exceptions import ValidationError

from apps.communities.models import Community, CommunityMember
from apps.communities.selectors import get_communities_queryset
from apps.posts.models import PostHashtag
from apps.posts.selectors import get_posts_feed_queryset
from apps.reels.models import ReelHashtag
from apps.reels.selectors import get_reels_feed_queryset
from apps.search.models import RecentSearch
from apps.social.models import Follow, FollowRequest
from apps.social.selectors import get_blocked_user_ids, get_following_user_ids

User = get_user_model()
MAX_SEARCH_QUERY_LENGTH = 100


def normalize_search_query(raw_query: str | None) -> str:
    """Trim whitespace and enforce maximum search query length."""
    cleaned = (raw_query or '').strip()
    if len(cleaned) > MAX_SEARCH_QUERY_LENGTH:
        raise ValidationError(
            {'q': [f'Search query cannot exceed {MAX_SEARCH_QUERY_LENGTH} characters.']}
        )
    return cleaned


def search_users_queryset(*, query: str, viewer):
    """Search active, non-blocked users by username, display_name, or public bio."""
    q = query.lstrip('@').strip()
    if not q:
        return User.objects.none()

    blocked_ids = get_blocked_user_ids(viewer)
    following_ids = get_following_user_ids(viewer)

    # Never match against private profile bios for non-followers
    bio_filter = Q(bio__icontains=q, profile__is_private=False)
    if viewer and viewer.is_authenticated:
        bio_filter |= Q(bio__icontains=q, id=viewer.id)
        if following_ids:
            bio_filter |= Q(bio__icontains=q, id__in=following_ids)

    qs = (
        User.objects.filter(is_active=True)
        .exclude(id__in=blocked_ids)
        .filter(Q(username__icontains=q) | Q(display_name__icontains=q) | bio_filter)
        .select_related('profile')
        .distinct()
        .order_by('-profile__followers_count', 'username', 'id')
    )

    if viewer and viewer.is_authenticated:
        qs = qs.annotate(
            is_following=Exists(Follow.objects.filter(follower=viewer, following=OuterRef('pk'))),
            has_pending_request=Exists(
                FollowRequest.objects.filter(
                    requester=viewer,
                    requested_user=OuterRef('pk'),
                    status=FollowRequest.STATUS_PENDING,
                )
            ),
        )
    else:
        qs = qs.annotate(
            is_following=Value(False, output_field=BooleanField()),
            has_pending_request=Value(False, output_field=BooleanField()),
        )

    return qs


def search_posts_queryset(*, query: str, viewer, post_type: str | None = None):
    """Search visible posts by caption, hashtag, location, or author."""
    q = query.lstrip('#@').strip()
    if not q:
        return get_posts_feed_queryset(viewer=viewer).none()

    qs = get_posts_feed_queryset(viewer=viewer).filter(
        Q(content__icontains=q)
        | Q(hashtags__name__icontains=q)
        | Q(location__icontains=q)
        | Q(user__username__icontains=q)
        | Q(user__display_name__icontains=q)
    )
    if post_type:
        qs = qs.filter(post_type=post_type)

    return qs.distinct().order_by('-likes_count', '-published_at', '-id')


def search_reels_queryset(*, query: str, viewer):
    """Search visible reels by title, caption, audio track, hashtag, or author."""
    q = query.lstrip('#@').strip()
    if not q:
        return get_reels_feed_queryset(viewer=viewer).none()

    return (
        get_reels_feed_queryset(viewer=viewer)
        .filter(
            Q(title__icontains=q)
            | Q(caption__icontains=q)
            | Q(audio_track__icontains=q)
            | Q(hashtags__name__icontains=q)
            | Q(user__username__icontains=q)
        )
        .distinct()
        .order_by('-views_count', '-published_at', '-id')
    )


def search_communities_queryset(*, query: str, viewer, category: str | None = None):
    """Search discoverable communities, excluding communities where viewer is banned."""
    q = query.strip()
    if not q:
        return Community.objects.none()

    qs = get_communities_queryset(viewer=viewer, search=q)
    if viewer and viewer.is_authenticated:
        banned_comm_ids = CommunityMember.objects.filter(
            user=viewer,
            status=CommunityMember.STATUS_BANNED,
        ).values_list('community_id', flat=True)
        qs = qs.exclude(id__in=banned_comm_ids)

    if category:
        qs = qs.filter(category__iexact=category.strip())

    return qs.order_by('-member_count', '-created_at', '-id')


def search_hashtags_unified(*, query: str, limit: int | None = None) -> list[dict]:
    """Merge PostHashtag and ReelHashtag counts into a unified hashtag result list."""
    q = query.lstrip('#').strip().lower()
    if not q:
        return []

    merged: dict[str, dict] = {}
    for tag in PostHashtag.objects.filter(name__icontains=q, posts_count__gt=0):
        merged[tag.name] = {
            'name': tag.name,
            'posts_count': tag.posts_count,
            'reels_count': 0,
            'total_count': tag.posts_count,
            'search_path': f'/search?q=%23{tag.name}',
        }

    for tag in ReelHashtag.objects.filter(name__icontains=q, reels_count__gt=0):
        if tag.name in merged:
            merged[tag.name]['reels_count'] = tag.reels_count
            merged[tag.name]['total_count'] += tag.reels_count
        else:
            merged[tag.name] = {
                'name': tag.name,
                'posts_count': 0,
                'reels_count': tag.reels_count,
                'total_count': tag.reels_count,
                'search_path': f'/search?q=%23{tag.name}',
            }

    results = sorted(merged.values(), key=lambda x: (-x['total_count'], x['name']))
    return results[:limit] if limit else results


def get_trending_hashtags(*, limit: int = 10) -> list[dict]:
    """Return top trending hashtags aggregated across Posts and Reels."""
    merged: dict[str, dict] = {}
    for tag in PostHashtag.objects.filter(posts_count__gt=0).order_by('-posts_count')[:30]:
        merged[tag.name] = {
            'name': tag.name,
            'posts_count': tag.posts_count,
            'reels_count': 0,
            'total_count': tag.posts_count,
            'search_path': f'/search?q=%23{tag.name}',
        }
    for tag in ReelHashtag.objects.filter(reels_count__gt=0).order_by('-reels_count')[:30]:
        if tag.name in merged:
            merged[tag.name]['reels_count'] = tag.reels_count
            merged[tag.name]['total_count'] += tag.reels_count
        else:
            merged[tag.name] = {
                'name': tag.name,
                'posts_count': 0,
                'reels_count': tag.reels_count,
                'total_count': tag.reels_count,
                'search_path': f'/search?q=%23{tag.name}',
            }
    return sorted(merged.values(), key=lambda x: (-x['total_count'], x['name']))[:limit]


def get_discovery_data(*, viewer, limit: int = 8) -> dict:
    """Return public discovery sections for ExplorePage and SearchPage Trending Now."""
    blocked_ids = get_blocked_user_ids(viewer)
    following_ids = get_following_user_ids(viewer)
    own_id = viewer.id if (viewer and viewer.is_authenticated) else None

    # Public-only discovery posts & reels (never leak private profiles/posts into public discovery)
    posts_qs = (
        get_posts_feed_queryset(viewer=None)
        .exclude(user_id__in=blocked_ids)
    )
    if own_id:
        posts_qs = posts_qs.exclude(user_id=own_id)
    popular_posts = list(posts_qs.order_by('-likes_count', '-comments_count', '-published_at', '-id')[:limit])

    reels_qs = (
        get_reels_feed_queryset(viewer=None)
        .exclude(user_id__in=blocked_ids)
    )
    if own_id:
        reels_qs = reels_qs.exclude(user_id=own_id)
    popular_reels = list(reels_qs.order_by('-views_count', '-likes_count', '-published_at', '-id')[:limit])

    exclude_user_ids = {*blocked_ids, *following_ids}
    if own_id:
        exclude_user_ids.add(own_id)
    suggested_users = list(
        User.objects.filter(is_active=True)
        .exclude(id__in=exclude_user_ids)
        .select_related('profile')
        .annotate(
            is_following=Value(False, output_field=BooleanField()),
            has_pending_request=Value(False, output_field=BooleanField()),
        )
        .order_by('-profile__followers_count', 'username', 'id')[:limit]
    )

    comm_qs = Community.objects.filter(is_active=True, privacy=Community.PRIVACY_PUBLIC).select_related(
        'owner', 'owner__profile'
    )
    if viewer and viewer.is_authenticated:
        banned_ids = CommunityMember.objects.filter(
            user=viewer,
            status=CommunityMember.STATUS_BANNED,
        ).values_list('community_id', flat=True)
        comm_qs = comm_qs.exclude(id__in=banned_ids)
    recommended_communities = list(comm_qs.order_by('-member_count', '-posts_count', '-id')[:limit])

    return {
        'suggested_users': suggested_users,
        'popular_posts': popular_posts,
        'popular_reels': popular_reels,
        'trending_hashtags': get_trending_hashtags(limit=limit),
        'recommended_communities': recommended_communities,
    }


def get_recent_searches_queryset(*, user):
    """Return private recent searches for authenticated user."""
    return RecentSearch.objects.filter(user=user).order_by('-updated_at')[:20]
