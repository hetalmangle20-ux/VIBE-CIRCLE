from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.communities.models import Community, CommunityJoinRequest, CommunityMember

User = get_user_model()


class CommunityModelTests(TestCase):
    """Database constraint tests for Communities models on MySQL."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='comm@vibecircle.app',
            username='commowner',
            display_name='Comm Owner',
            password='StrongPassword123!',
        )
        self.comm = Community.objects.create(
            owner=self.user,
            name='Shader Artists',
            slug='shader-artists',
        )

    def test_unique_slug_member_and_join_request_constraints(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Community.objects.create(owner=self.user, name='Other', slug='shader-artists')

        CommunityMember.objects.create(community=self.comm, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                CommunityMember.objects.create(community=self.comm, user=self.user)

        CommunityJoinRequest.objects.create(community=self.comm, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                CommunityJoinRequest.objects.create(community=self.comm, user=self.user)
