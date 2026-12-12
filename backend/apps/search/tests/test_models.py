from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.search.models import RecentSearch

User = get_user_model()


class SearchModelTests(TestCase):
    """Database constraint tests for RecentSearch on MySQL."""

    def test_unique_user_normalized_query_constraint(self):
        user = User.objects.create_user(
            email='s@vibecircle.app',
            username='searcher',
            display_name='Searcher',
            password='StrongPassword123!',
        )
        RecentSearch.objects.create(user=user, query='#Shaders', normalized_query='#shaders')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                RecentSearch.objects.create(user=user, query='#shaders', normalized_query='#shaders')
