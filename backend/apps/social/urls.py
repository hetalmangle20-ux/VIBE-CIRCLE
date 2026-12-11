from django.urls import path

from apps.social.views import (
    BlockedUsersListView,
    FollowRequestAcceptView,
    FollowRequestCancelView,
    FollowRequestRejectView,
    FollowRequestsListView,
    FollowStatusView,
    FollowToggleView,
    FollowersListView,
    FollowingListView,
    SuggestedUsersView,
    UserBlockView,
)

urlpatterns = [
    path('users/<uuid:user_id>/follow/', FollowToggleView.as_view(), name='social-follow'),
    path('users/<uuid:user_id>/status/', FollowStatusView.as_view(), name='social-status'),
    path('users/<uuid:user_id>/followers/', FollowersListView.as_view(), name='social-followers'),
    path('users/<uuid:user_id>/following/', FollowingListView.as_view(), name='social-following'),
    path('users/<uuid:user_id>/block/', UserBlockView.as_view(), name='social-block'),
    path('follow-requests/', FollowRequestsListView.as_view(), name='social-follow-requests'),
    path('follow-requests/<uuid:request_id>/accept/', FollowRequestAcceptView.as_view(), name='social-follow-request-accept'),
    path('follow-requests/<uuid:request_id>/reject/', FollowRequestRejectView.as_view(), name='social-follow-request-reject'),
    path('follow-requests/<uuid:request_id>/', FollowRequestCancelView.as_view(), name='social-follow-request-cancel'),
    path('blocked/', BlockedUsersListView.as_view(), name='social-blocked'),
    path('suggestions/', SuggestedUsersView.as_view(), name='social-suggestions'),
]
