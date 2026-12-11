from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone

from apps.stories.models import Story, StoryHighlight, StoryHighlightItem, StoryReaction, StoryView

User = get_user_model()


class StoryModelTests(TestCase):
    """Database constraint tests for Stories models on MySQL."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='story@vibecircle.app',
            username='storyuser',
            display_name='Story User',
            password='StrongPassword123!',
        )
        self.story = Story.objects.create(
            user=self.user,
            media_file='/media/stories/images/test.png',
            expires_at=timezone.now() + timedelta(hours=24),
        )

    def test_unique_view_reaction_and_highlight_constraints(self):
        StoryView.objects.create(story=self.story, viewer=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                StoryView.objects.create(story=self.story, viewer=self.user)

        StoryReaction.objects.create(story=self.story, user=self.user, emoji='🔥')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                StoryReaction.objects.create(story=self.story, user=self.user, emoji='💜')

        hl = StoryHighlight.objects.create(user=self.user, title='Tokyo')
        StoryHighlightItem.objects.create(highlight=hl, story=self.story, position=0)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                StoryHighlightItem.objects.create(highlight=hl, story=self.story, position=1)
