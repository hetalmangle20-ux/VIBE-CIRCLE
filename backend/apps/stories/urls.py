from django.urls import path

from apps.stories.views import (
    StoriesFeedView,
    StoryCreateView,
    StoryDetailView,
    StoryHighlightsView,
    StoryReactionView,
    StoryReplyView,
    StoryViewersListView,
    StoryViewTrackView,
    UserStoriesView,
)

urlpatterns = [
    path('feed/', StoriesFeedView.as_view(), name='stories-feed'),
    path('highlights/', StoryHighlightsView.as_view(), name='stories-highlights'),
    path('user/<str:username>/', UserStoriesView.as_view(), name='stories-user'),
    path('', StoryCreateView.as_view(), name='stories-create'),
    path('<uuid:story_id>/', StoryDetailView.as_view(), name='stories-detail'),
    path('<uuid:story_id>/view/', StoryViewTrackView.as_view(), name='stories-view'),
    path('<uuid:story_id>/viewers/', StoryViewersListView.as_view(), name='stories-viewers'),
    path('<uuid:story_id>/reactions/', StoryReactionView.as_view(), name='stories-reactions'),
    path('<uuid:story_id>/replies/', StoryReplyView.as_view(), name='stories-replies'),
]
