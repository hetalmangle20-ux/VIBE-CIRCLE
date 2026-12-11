import django_filters

from apps.moderation.models import Report


class ReportFilter(django_filters.FilterSet):
    """FilterSet for the moderator report queue."""

    target_type = django_filters.ChoiceFilter(choices=Report.TARGET_CHOICES)
    reason = django_filters.ChoiceFilter(choices=Report.REASON_CHOICES)
    status = django_filters.ChoiceFilter(choices=Report.STATUS_CHOICES)

    class Meta:
        model = Report
        fields = ['target_type', 'reason', 'status']
