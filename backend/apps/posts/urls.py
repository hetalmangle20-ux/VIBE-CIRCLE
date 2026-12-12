from django.urls import path

from apps.posts.views import (
    PostCommentDetailView,
    PostCommentsView,
    PostCreateView,
    PostDetailView,
    PostFeedView,
    PostLikeView,
    PostSaveView,
    PostShareView,
    SavedPostsListView,
    UserPostsListView,
)

urlpatterns = [
    path('feed/', PostFeedView.as_view(), name='posts-feed'),
    path('saved/', SavedPostsListView.as_view(), name='posts-saved'),
    path('user/<str:username>/', UserPostsListView.as_view(), name='posts-user'),
    path('comments/<uuid:comment_id>/', PostCommentDetailView.as_view(), name='posts-comment-detail'),
    path('', PostCreateView.as_view(), name='posts-create'),
    path('<uuid:post_id>/', PostDetailView.as_view(), name='posts-detail'),
    path('<uuid:post_id>/like/', PostLikeView.as_view(), name='posts-like'),
    path('<uuid:post_id>/save/', PostSaveView.as_view(), name='posts-save'),
    path('<uuid:post_id>/share/', PostShareView.as_view(), name='posts-share'),
    path('<uuid:post_id>/comments/', PostCommentsView.as_view(), name='posts-comments'),
]
