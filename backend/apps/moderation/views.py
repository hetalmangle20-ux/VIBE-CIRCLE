from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.moderation.filters import ReportFilter
from apps.moderation.models import Report
from apps.moderation.permissions import IsModeratorOrSuperAdmin, IsSuperAdmin
from apps.moderation.selectors import (
    get_moderation_actions_queryset,
    get_moderation_queue_queryset,
    get_moderation_stats,
    get_moderators_queryset,
    get_my_report_or_404,
    get_my_reports_queryset,
    get_report_for_moderator_or_404,
)
from apps.moderation.serializers import (
    AssignReportSerializer,
    CreateModerationActionSerializer,
    ModerationActionSerializer,
    ModeratorReportSerializer,
    MyReportSerializer,
    ReportDecisionSerializer,
    SetModeratorRoleSerializer,
    SubmitReportSerializer,
    UpdateReportSerializer,
)
from apps.moderation.services import (
    assign_report,
    issue_moderation_action,
    set_moderator_role,
    submit_report,
    update_report,
)


class SubmitReportView(APIView):
    """Submit a new content or user report."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'moderation_report'

    @extend_schema(
        request=SubmitReportSerializer,
        responses={201: MyReportSerializer},
        tags=['Moderation'],
    )
    def post(self, request):
        serializer = SubmitReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report, created = submit_report(reporter=request.user, **serializer.validated_data)
        code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
        msg = 'Report submitted for review.' if created else 'Existing pending report retrieved.'
        return success_response(
            data=MyReportSerializer(report).data,
            message=msg,
            status_code=code,
        )


class MyReportsListView(APIView):
    """List reports submitted by the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: MyReportSerializer(many=True)}, tags=['Moderation'])
    def get(self, request):
        queryset = get_my_reports_queryset(user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = MyReportSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class MyReportDetailView(APIView):
    """Retrieve details of a single report submitted by the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: MyReportSerializer}, tags=['Moderation'])
    def get(self, request, report_id):
        report = get_my_report_or_404(report_id=report_id, user=request.user)
        return success_response(
            data=MyReportSerializer(report).data,
            message='Report retrieved successfully.',
        )


class ModerationQueueView(APIView):
    """Moderator-only paginated report queue with filtering."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(responses={200: ModeratorReportSerializer(many=True)}, tags=['Moderation'])
    def get(self, request):
        queryset = get_moderation_queue_queryset()
        filtered = ReportFilter(request.query_params, queryset=queryset).qs
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(filtered, request)
        serializer = ModeratorReportSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class ModeratorReportDetailView(APIView):
    """Moderator-only report detail and status/notes update."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(responses={200: ModeratorReportSerializer}, tags=['Moderation'])
    def get(self, request, report_id):
        report = get_report_for_moderator_or_404(report_id=report_id)
        return success_response(
            data=ModeratorReportSerializer(report).data,
            message='Report details retrieved.',
        )

    @extend_schema(
        request=UpdateReportSerializer,
        responses={200: ModeratorReportSerializer},
        tags=['Moderation'],
    )
    def patch(self, request, report_id):
        serializer = UpdateReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report = update_report(
            report_id=report_id,
            moderator=request.user,
            **serializer.validated_data,
        )
        return success_response(
            data=ModeratorReportSerializer(report).data,
            message='Report updated successfully.',
        )


class AssignReportView(APIView):
    """Assign a report to self or an authorized moderator."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(
        request=AssignReportSerializer,
        responses={200: ModeratorReportSerializer},
        tags=['Moderation'],
    )
    def post(self, request, report_id):
        serializer = AssignReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report = assign_report(
            report_id=report_id,
            moderator=request.user,
            assignee_id=serializer.validated_data.get('assignee_id'),
        )
        return success_response(
            data=ModeratorReportSerializer(report).data,
            message='Report assigned successfully.',
        )


class _ReportTransitionView(APIView):
    permission_classes = [IsModeratorOrSuperAdmin]
    target_status = Report.STATUS_ACTION_TAKEN
    success_message = 'Report updated.'

    @extend_schema(
        request=ReportDecisionSerializer,
        responses={200: ModeratorReportSerializer},
        tags=['Moderation'],
    )
    def post(self, request, report_id):
        serializer = ReportDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report = update_report(
            report_id=report_id,
            moderator=request.user,
            status=self.target_status,
            resolution_details=serializer.validated_data.get('resolution_details'),
            moderator_notes=serializer.validated_data.get('moderator_notes'),
        )
        return success_response(
            data=ModeratorReportSerializer(report).data,
            message=self.success_message,
        )


class ResolveReportView(_ReportTransitionView):
    target_status = Report.STATUS_ACTION_TAKEN
    success_message = 'Report resolved.'


class DismissReportView(_ReportTransitionView):
    target_status = Report.STATUS_DISMISSED
    success_message = 'Report dismissed.'


class EscalateReportView(_ReportTransitionView):
    target_status = Report.STATUS_ESCALATED
    success_message = 'Report escalated.'


class ModerationActionsView(APIView):
    """List moderation audit history or issue a new moderation action."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(responses={200: ModerationActionSerializer(many=True)}, tags=['Moderation'])
    def get(self, request):
        queryset = get_moderation_actions_queryset()
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ModerationActionSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreateModerationActionSerializer,
        responses={201: ModerationActionSerializer},
        tags=['Moderation'],
    )
    def post(self, request):
        serializer = CreateModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = issue_moderation_action(
            moderator=request.user,
            **serializer.validated_data,
        )
        return success_response(
            data=ModerationActionSerializer(action).data,
            message='Moderation action issued.',
            status_code=status.HTTP_201_CREATED,
        )


class UserModerationHistoryView(APIView):
    """Retrieve immutable moderation history for a specific user."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(responses={200: ModerationActionSerializer(many=True)}, tags=['Moderation'])
    def get(self, request, user_id):
        queryset = get_moderation_actions_queryset(target_user_id=user_id)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ModerationActionSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class SetModeratorRoleView(APIView):
    """SuperAdmin-only endpoint to grant or revoke moderator privileges."""

    permission_classes = [IsSuperAdmin]

    @extend_schema(request=SetModeratorRoleSerializer, tags=['Moderation'])
    def post(self, request, user_id):
        serializer = SetModeratorRoleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = set_moderator_role(
            actor=request.user,
            target_user_id=user_id,
            is_moderator=serializer.validated_data['is_moderator'],
        )
        return success_response(
            data={'id': str(user.id), 'username': user.username, 'is_staff': user.is_staff},
            message='Moderator role updated.',
        )


class MyModerationStatusView(APIView):
    """Return the authenticated user's own public-safe account restriction status."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Moderation'])
    def get(self, request):
        from apps.moderation.enforcement import sync_and_get_moderation_state

        state = sync_and_get_moderation_state(request.user)
        if state is None:
            payload = {
                'status': 'active',
                'restricted_until': None,
                'can_post': True,
                'can_comment': True,
                'can_message': True,
            }
        else:
            payload = {
                'status': state.status,
                'restricted_until': state.restricted_until,
                'can_post': state.can_post,
                'can_comment': state.can_comment,
                'can_message': state.can_message,
            }
        return success_response(
            data=payload,
            message='Account moderation status retrieved.',
        )


class ModerationStatsView(APIView):
    """Moderator-only aggregated report and restriction metrics."""

    permission_classes = [IsModeratorOrSuperAdmin]

    @extend_schema(tags=['Moderation'])
    def get(self, request):
        stats = get_moderation_stats()
        recent = ModerationActionSerializer(
            get_moderation_actions_queryset()[:5], many=True
        ).data
        return success_response(
            data={**stats, 'recent_actions': recent},
            message='Moderation statistics retrieved.',
        )


class ModeratorsListView(APIView):
    """SuperAdmin-only list of current moderators and superadmins."""

    permission_classes = [IsSuperAdmin]

    @extend_schema(tags=['Moderation'])
    def get(self, request):
        search = request.query_params.get('q', '')
        qs = get_moderators_queryset(search=search)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                'id': str(u.id),
                'username': u.username,
                'display_name': u.display_name,
                'email': u.email,
                'avatar_url': u.avatar_url,
                'is_staff': u.is_staff,
                'is_superuser': u.is_superuser,
            }
            for u in page
        ]
        return paginator.get_paginated_response(data)
