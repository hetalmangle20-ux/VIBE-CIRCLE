import django_filters

from apps.reels.models import Reel


class ReelFilter(django_filters.FilterSet):
    """FilterSet for discovering reels by hashtag or creator username."""

    hashtag = django_filters.CharFilter(field_name='hashtags__name', lookup_expr='iexact')
    username = django_filters.CharFilter(field_name='user__username', lookup_expr='iexact')

    class Meta:
        model = Reel
        fields = ['hashtag', 'username']
