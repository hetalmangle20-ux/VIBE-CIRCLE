from django.urls import path

from apps.profiles.views import (
    AvatarUploadView,
    CoverUploadView,
    OwnProfileView,
    PublicProfileView,
)

urlpatterns = [
    path('me/', OwnProfileView.as_view(), name='profile-me'),
    path('me/avatar/', AvatarUploadView.as_view(), name='profile-me-avatar'),
    path('me/cover/', CoverUploadView.as_view(), name='profile-me-cover'),
    path('<str:username>/', PublicProfileView.as_view(), name='profile-public'),
]
