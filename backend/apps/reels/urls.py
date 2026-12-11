from django.urls import path

from apps.reels.views import (
    ReelCommentDeleteView,
    ReelCommentsView,
    ReelCreateView,
    ReelDetailView,
    ReelFeedView,
    ReelLikeView,
    ReelSaveView,
    ReelShareView,
    ReelViewTrackView,
    SavedReelsListView,
    UserReelsListView,
)

urlpatterns = [
    path('feed/', ReelFeedView.as_view(), name='reels-feed'),
    path('saved/', SavedReelsListView.as_view(), name='reels-saved'),
    path('user/<str:username>/', UserReelsListView.as_view(), name='reels-user'),
    path('comments/<uuid:comment_id>/', ReelCommentDeleteView.as_view(), name='reels-comment-delete'),
    path('', ReelCreateView.as_view(), name='reels-create'),
    path('<uuid:reel_id>/', ReelDetailView.as_view(), name='reels-detail'),
    path('<uuid:reel_id>/like/', ReelLikeView.as_view(), name='reels-like'),
    path('<uuid:reel_id>/save/', ReelSaveView.as_view(), name='reels-save'),
    path('<uuid:reel_id>/share/', ReelShareView.as_view(), name='reels-share'),
    path('<uuid:reel_id>/view/', ReelViewTrackView.as_view(), name='reels-view'),
    path('<uuid:reel_id>/comments/', ReelCommentsView.as_view(), name='reels-comments'),
]
