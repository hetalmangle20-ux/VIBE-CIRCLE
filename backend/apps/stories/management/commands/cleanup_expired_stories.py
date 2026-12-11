from django.core.management.base import BaseCommand

from apps.stories.services import cleanup_expired_stories


class Command(BaseCommand):
    help = 'Soft-delete expired stories past the grace window and remove unhighlighted media.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--grace-hours',
            type=int,
            default=24,
            help='Hours after expires_at before expired stories and media are cleaned up.',
        )

    def handle(self, *args, **options):
        cleaned = cleanup_expired_stories(grace_hours=options['grace_hours'])
        self.stdout.write(self.style.SUCCESS(f'Cleaned up {cleaned} expired stories.'))
