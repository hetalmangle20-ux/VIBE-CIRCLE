import django_filters

from apps.moderation.models import Report


class ReportFilter(django_filters.FilterSet):
    """FilterSet for the moderator report queue."""

    target_type = django_filters.ChoiceFilter(choices=Report.TARGET_CHOICES)
    reason = django_filters.ChoiceFilter(choices=Report.REASON_CHOICES)
    status = django_filters.ChoiceFilter(choices=Report.STATUS_CHOICES)
    assigned_moderator = django_filters.UUIDFilter(field_name='assigned_moderator_id')

    class Meta:
        model = Report
        fields = ['target_type', 'reason', 'status', 'assigned_moderator']
