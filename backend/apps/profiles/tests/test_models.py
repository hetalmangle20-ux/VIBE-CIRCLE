from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.test import TestCase

from apps.profiles.models import UserProfile

User = get_user_model()


class UserProfileModelTests(TestCase):
    """Database tests for UserProfile auto-creation and constraints."""

    def test_profile_created_automatically_for_new_user(self):
        user = User.objects.create_user(
            email='signal@vibecircle.app',
            username='signaluser',
            display_name='Signal User',
            password='StrongPassword123!',
        )
        self.assertTrue(UserProfile.objects.filter(user=user).exists())
        self.assertFalse(user.profile.is_private)
        self.assertEqual(user.profile.followers_count, 0)

    def test_duplicate_profile_for_same_user_raises_integrity_error(self):
        user = User.objects.create_user(
            email='oneprofile@vibecircle.app',
            username='oneprofile',
            display_name='One Profile',
            password='StrongPassword123!',
        )
        with self.assertRaises(IntegrityError):
            UserProfile.objects.create(user=user)
