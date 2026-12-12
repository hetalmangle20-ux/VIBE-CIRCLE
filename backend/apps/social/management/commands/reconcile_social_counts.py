from django.core.management.base import BaseCommand

from apps.social.services import reconcile_all_profile_follow_counts


class Command(BaseCommand):
    help = 'Verify and repair followers_count and following_count on all UserProfile records.'

    def handle(self, *args, **options):
        updated = reconcile_all_profile_follow_counts()
        self.stdout.write(
            self.style.SUCCESS(f'Reconciled follow counters on {updated} profile(s).')
        )
