from django.urls import path

from apps.communities.views import (
    CommunityDetailView,
    CommunityJoinView,
    CommunityLeaveView,
    CommunityListCreateView,
    CommunityMediaUploadView,
    CommunityMemberBanView,
    CommunityMemberRemoveView,
    CommunityMemberRoleView,
    CommunityMembersListView,
    CommunityPostsView,
    CommunityRequestApproveView,
    CommunityRequestRejectView,
    CommunityRequestsListView,
)

urlpatterns = [
    path('', CommunityListCreateView.as_view(), name='communities-list-create'),
    path('<slug:slug>/', CommunityDetailView.as_view(), name='communities-detail'),
    path('<slug:slug>/media/', CommunityMediaUploadView.as_view(), name='communities-media'),
    path('<slug:slug>/join/', CommunityJoinView.as_view(), name='communities-join'),
    path('<slug:slug>/leave/', CommunityLeaveView.as_view(), name='communities-leave'),
    path('<slug:slug>/members/', CommunityMembersListView.as_view(), name='communities-members'),
    path('<slug:slug>/members/<uuid:user_id>/remove/', CommunityMemberRemoveView.as_view(), name='communities-member-remove'),
    path('<slug:slug>/members/<uuid:user_id>/ban/', CommunityMemberBanView.as_view(), name='communities-member-ban'),
    path('<slug:slug>/members/<uuid:user_id>/role/', CommunityMemberRoleView.as_view(), name='communities-member-role'),
    path('<slug:slug>/requests/', CommunityRequestsListView.as_view(), name='communities-requests'),
    path('<slug:slug>/requests/<uuid:request_id>/approve/', CommunityRequestApproveView.as_view(), name='communities-request-approve'),
    path('<slug:slug>/requests/<uuid:request_id>/reject/', CommunityRequestRejectView.as_view(), name='communities-request-reject'),
    path('<slug:slug>/posts/', CommunityPostsView.as_view(), name='communities-posts'),
]
