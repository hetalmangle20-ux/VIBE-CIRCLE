import django_filters

from apps.posts.models import Post


class PostFilter(django_filters.FilterSet):
    """FilterSet for filtering posts by hashtag, username, or post_type."""

    hashtag = django_filters.CharFilter(field_name='hashtags__name', lookup_expr='iexact')
    username = django_filters.CharFilter(field_name='user__username', lookup_expr='iexact')
    post_type = django_filters.ChoiceFilter(choices=Post.TYPE_CHOICES)

    class Meta:
        model = Post
        fields = ['hashtag', 'username', 'post_type']
