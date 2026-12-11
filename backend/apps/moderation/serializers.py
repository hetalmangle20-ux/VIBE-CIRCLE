from rest_framework import serializers

from apps.moderation.models import ModerationAction, Report


class SubmitReportSerializer(serializers.Serializer):
    """Validates user report submission."""

    target_type = serializers.ChoiceField(choices=Report.TARGET_CHOICES)
    target_id = serializers.UUIDField()
    reason = serializers.ChoiceField(choices=Report.REASON_CHOICES)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')


class MyReportSerializer(serializers.ModelSerializer):
    """User-facing report serializer (strictly omits private moderator_notes)."""

    reported_username = serializers.CharField(source='reported_user.username', read_only=True, default=None)

    class Meta:
        model = Report
        fields = [
            'id',
            'target_type',
            'target_id',
            'reported_username',
            'reason',
            'description',
            'status',
            'resolution_details',
            'resolved_at',
            'created_at',
            'updated_at',
        ]


class ModeratorReportSerializer(serializers.ModelSerializer):
    """Moderator-facing report serializer including internal notes and assignment."""

    reporter_username = serializers.CharField(source='reporter.username', read_only=True)
    reported_username = serializers.CharField(source='reported_user.username', read_only=True, default=None)
    assigned_moderator_username = serializers.CharField(
        source='assigned_moderator.username', read_only=True, default=None
    )

    class Meta:
        model = Report
        fields = [
            'id',
            'reporter_id',
            'reporter_username',
            'reported_user_id',
            'reported_username',
            'target_type',
            'target_id',
            'reason',
            'description',
            'status',
            'assigned_moderator_id',
            'assigned_moderator_username',
            'moderator_notes',
            'resolution_details',
            'resolved_at',
            'created_at',
            'updated_at',
        ]


class UpdateReportSerializer(serializers.Serializer):
    """Validates moderator updates to a report."""

    status = serializers.ChoiceField(choices=Report.STATUS_CHOICES, required=False)
    moderator_notes = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    resolution_details = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class AssignReportSerializer(serializers.Serializer):
    """Validates assigning a report to self or another moderator."""

    assignee_id = serializers.UUIDField(required=False, allow_null=True)


class ReportDecisionSerializer(serializers.Serializer):
    """Validates resolve, dismiss, or escalate actions on a report."""

    resolution_details = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')
    moderator_notes = serializers.CharField(max_length=3000, required=False, allow_blank=True)


class CreateModerationActionSerializer(serializers.Serializer):
    """Validates issuing a moderation action."""

    target_user_id = serializers.UUIDField()
    action_type = serializers.ChoiceField(choices=ModerationAction.ACTION_CHOICES)
    reason = serializers.CharField(max_length=2000)
    target_type = serializers.CharField(max_length=24, required=False, allow_blank=True, default='')
    target_id = serializers.UUIDField(required=False, allow_null=True)
    related_report_id = serializers.UUIDField(required=False, allow_null=True)
    duration_hours = serializers.IntegerField(min_value=1, max_value=8760, required=False, allow_null=True)
    can_post = serializers.BooleanField(required=False, default=False)
    can_comment = serializers.BooleanField(required=False, default=False)
    can_message = serializers.BooleanField(required=False, default=False)


class ModerationActionSerializer(serializers.ModelSerializer):
    """Serializes immutable moderation action audit history."""

    target_username = serializers.CharField(source='target_user.username', read_only=True)
    moderator_username = serializers.CharField(source='moderator.username', read_only=True, default=None)

    class Meta:
        model = ModerationAction
        fields = [
            'id',
            'target_user_id',
            'target_username',
            'moderator_id',
            'moderator_username',
            'related_report_id',
            'target_type',
            'target_id',
            'action_type',
            'reason',
            'starts_at',
            'expires_at',
            'is_active',
            'created_at',
        ]


class SetModeratorRoleSerializer(serializers.Serializer):
    """Validates SuperAdmin granting/revoking moderator role."""

    is_moderator = serializers.BooleanField()
