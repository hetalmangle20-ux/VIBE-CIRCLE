from django.urls import path

from apps.profiles.views import (
    AvatarUploadView,
    CoverUploadView,
    CreatorAnalyticsView,
    OwnProfileView,
    PublicProfileView,
)

urlpatterns = [
    path('me/', OwnProfileView.as_view(), name='profile-me'),
    path('me/analytics/', CreatorAnalyticsView.as_view(), name='profile-me-analytics'),
    path('me/avatar/', AvatarUploadView.as_view(), name='profile-me-avatar'),
    path('me/cover/', CoverUploadView.as_view(), name='profile-me-cover'),
    path('<str:username>/', PublicProfileView.as_view(), name='profile-public'),
]
