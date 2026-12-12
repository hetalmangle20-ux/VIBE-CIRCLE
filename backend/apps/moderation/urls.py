from django.urls import path

from apps.moderation.views import (
    AssignReportView,
    DismissReportView,
    EscalateReportView,
    ModerationActionsView,
    ModerationQueueView,
    ModerationStatsView,
    ModeratorReportDetailView,
    ModeratorsListView,
    MyModerationStatusView,
    MyReportDetailView,
    MyReportsListView,
    ResolveReportView,
    SetModeratorRoleView,
    SubmitReportView,
    UserModerationHistoryView,
)

urlpatterns = [
    path('reports/', SubmitReportView.as_view(), name='moderation-report-submit'),
    path('reports/my/', MyReportsListView.as_view(), name='moderation-my-reports'),
    path('reports/my/<uuid:report_id>/', MyReportDetailView.as_view(), name='moderation-my-report-detail'),
    path('status/me/', MyModerationStatusView.as_view(), name='moderation-my-status'),
    path('stats/', ModerationStatsView.as_view(), name='moderation-stats'),
    path('moderators/', ModeratorsListView.as_view(), name='moderation-moderators'),
    path('queue/', ModerationQueueView.as_view(), name='moderation-queue'),
    path('reports/<uuid:report_id>/', ModeratorReportDetailView.as_view(), name='moderation-report-detail'),
    path('reports/<uuid:report_id>/assign/', AssignReportView.as_view(), name='moderation-report-assign'),
    path('reports/<uuid:report_id>/resolve/', ResolveReportView.as_view(), name='moderation-report-resolve'),
    path('reports/<uuid:report_id>/dismiss/', DismissReportView.as_view(), name='moderation-report-dismiss'),
    path('reports/<uuid:report_id>/escalate/', EscalateReportView.as_view(), name='moderation-report-escalate'),
    path('actions/', ModerationActionsView.as_view(), name='moderation-actions'),
    path('users/<uuid:user_id>/history/', UserModerationHistoryView.as_view(), name='moderation-user-history'),
    path('users/<uuid:user_id>/role/', SetModeratorRoleView.as_view(), name='moderation-user-role'),
]
