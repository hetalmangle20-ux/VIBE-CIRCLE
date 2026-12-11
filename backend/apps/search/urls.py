from django.urls import path

from apps.search.views import (
    CommunitySearchView,
    DiscoveryView,
    GlobalSearchView,
    HashtagSearchView,
    PostSearchView,
    RecentSearchDeleteView,
    RecentSearchListCreateClearView,
    ReelSearchView,
    SearchSuggestionsView,
    UserSearchView,
)

urlpatterns = [
    path('', GlobalSearchView.as_view(), name='search-global'),
    path('users/', UserSearchView.as_view(), name='search-users'),
    path('posts/', PostSearchView.as_view(), name='search-posts'),
    path('reels/', ReelSearchView.as_view(), name='search-reels'),
    path('communities/', CommunitySearchView.as_view(), name='search-communities'),
    path('hashtags/', HashtagSearchView.as_view(), name='search-hashtags'),
    path('suggestions/', SearchSuggestionsView.as_view(), name='search-suggestions'),
    path('discovery/', DiscoveryView.as_view(), name='search-discovery'),
    path('recent/', RecentSearchListCreateClearView.as_view(), name='search-recent'),
    path('recent/<uuid:search_id>/', RecentSearchDeleteView.as_view(), name='search-recent-delete'),
]
