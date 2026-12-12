from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.social.models import Follow, FollowRequest, UserBlock

User = get_user_model()


class SocialModelTests(TestCase):
    """Database constraint tests for Social models on MySQL."""

    def setUp(self):
        self.u1 = User.objects.create_user(
            email='u1@vibecircle.app',
            username='userone',
            display_name='User One',
            password='StrongPassword123!',
        )
        self.u2 = User.objects.create_user(
            email='u2@vibecircle.app',
            username='usertwo',
            display_name='User Two',
            password='StrongPassword123!',
        )

    def test_unique_follow_request_and_block_constraints(self):
        Follow.objects.create(follower=self.u1, following=self.u2)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Follow.objects.create(follower=self.u1, following=self.u2)

        FollowRequest.objects.create(requester=self.u1, requested_user=self.u2)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                FollowRequest.objects.create(requester=self.u1, requested_user=self.u2)

        UserBlock.objects.create(blocker=self.u1, blocked=self.u2)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                UserBlock.objects.create(blocker=self.u1, blocked=self.u2)
