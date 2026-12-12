from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.reels.models import Reel, ReelHashtag, ReelLike, ReelSave

User = get_user_model()


class ReelModelTests(TestCase):
    """Database constraint tests for Reels models on MySQL."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='reel@vibecircle.app',
            username='reelcreator',
            display_name='Reel Creator',
            password='StrongPassword123!',
        )
        self.reel = Reel.objects.create(
            user=self.user,
            title='Shader Loop',
            video_file='/media/reels/videos/sample.mp4',
        )

    def test_unique_like_and_save_constraints(self):
        ReelLike.objects.create(reel=self.reel, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                ReelLike.objects.create(reel=self.reel, user=self.user)

        ReelSave.objects.create(reel=self.reel, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                ReelSave.objects.create(reel=self.reel, user=self.user)

    def test_unique_hashtag_constraint(self):
        ReelHashtag.objects.create(name='3dart')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                ReelHashtag.objects.create(name='3dart')
