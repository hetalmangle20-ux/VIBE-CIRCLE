from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.posts.models import Post, PostComment

User = get_user_model()


class PostsPermissionTests(APITestCase):
    """Authorization and privacy tests for Posts."""

    def setUp(self):
        self.owner = User.objects.create_user(
            email='owner@vibecircle.app',
            username='postowner',
            display_name='Post Owner',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='other@vibecircle.app',
            username='otheruser',
            display_name='Other User',
            password='StrongPassword123!',
        )
        self.third = User.objects.create_user(
            email='third@vibecircle.app',
            username='thirduser',
            display_name='Third User',
            password='StrongPassword123!',
        )
        self.post = Post.objects.create(user=self.owner, content='Owner post')
        self.private_post = Post.objects.create(
            user=self.owner,
            content='Secret post',
            visibility=Post.VISIBILITY_PRIVATE,
        )
        self.comment = PostComment.objects.create(post=self.post, user=self.other, content='Nice')
        self.owner_token = generate_jwt_tokens_for_user(self.owner)['access']
        self.third_token = generate_jwt_tokens_for_user(self.third)['access']

    def test_unauthenticated_mutations_rejected(self):
        endpoints = [
            ('post', reverse('posts-create')),
            ('patch', reverse('posts-detail', kwargs={'post_id': self.post.id})),
            ('delete', reverse('posts-detail', kwargs={'post_id': self.post.id})),
            ('post', reverse('posts-like', kwargs={'post_id': self.post.id})),
            ('post', reverse('posts-save', kwargs={'post_id': self.post.id})),
            ('post', reverse('posts-comments', kwargs={'post_id': self.post.id})),
            ('get', reverse('posts-saved')),
        ]
        for method, url in endpoints:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_owner_cannot_modify_post_or_access_private_post(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.third_token}')
        detail_url = reverse('posts-detail', kwargs={'post_id': self.post.id})
        self.assertEqual(
            self.client.patch(detail_url, {'content': 'Hacked'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(detail_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(reverse('posts-detail', kwargs={'post_id': self.private_post.id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse('posts-like', kwargs={'post_id': self.private_post.id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_comment_edit_and_delete_permissions(self):
        comment_url = reverse('posts-comment-detail', kwargs={'comment_id': self.comment.id})

        # Third user cannot edit or delete
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.third_token}')
        self.assertEqual(
            self.client.patch(comment_url, {'content': 'Hack'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.delete(comment_url).status_code, status.HTTP_403_FORBIDDEN)

        # Post owner cannot edit someone else's comment, but CAN delete it
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.owner_token}')
        self.assertEqual(
            self.client.patch(comment_url, {'content': 'Edited by owner'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.delete(comment_url).status_code, status.HTTP_200_OK)
