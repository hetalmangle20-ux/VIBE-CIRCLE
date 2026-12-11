import django_filters

from apps.communities.models import Community


class CommunityFilter(django_filters.FilterSet):
    """FilterSet for discovering communities by category or privacy."""

    category = django_filters.CharFilter(field_name='category', lookup_expr='iexact')
    privacy = django_filters.ChoiceFilter(choices=Community.PRIVACY_CHOICES)

    class Meta:
        model = Community
        fields = ['category', 'privacy']
