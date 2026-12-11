from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.posts.models import Post, PostHashtag, PostLike, PostMention, PostSave

User = get_user_model()


class PostModelTests(TestCase):
    """Database constraint tests for Posts models on MySQL."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='post@vibecircle.app',
            username='postauthor',
            display_name='Post Author',
            password='StrongPassword123!',
        )
        self.post = Post.objects.create(user=self.user, content='Hello Vibe Circle')

    def test_unique_like_save_mention_and_hashtag_constraints(self):
        PostLike.objects.create(post=self.post, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                PostLike.objects.create(post=self.post, user=self.user)

        PostSave.objects.create(post=self.post, user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                PostSave.objects.create(post=self.post, user=self.user)

        PostMention.objects.create(post=self.post, mentioned_user=self.user)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                PostMention.objects.create(post=self.post, mentioned_user=self.user)

        PostHashtag.objects.create(name='vibecircle')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                PostHashtag.objects.create(name='vibecircle')
