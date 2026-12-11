from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.communities.services import create_community, remove_or_ban_member
from apps.posts.services import create_post
from apps.reels.models import Reel, ReelHashtag

User = get_user_model()


class SearchAPITests(APITestCase):
    """End-to-end API, privacy, and ranking tests against MySQL for Search & Discovery."""

    def setUp(self):
        self.alex = User.objects.create_user(
            email='alex@vibecircle.app',
            username='alex.rivera',
            display_name='Alex Rivera',
            bio='3D motion designer',
            password='StrongPassword123!',
        )
        self.maya = User.objects.create_user(
            email='maya@vibecircle.app',
            username='maya.lin',
            display_name='Maya Lin',
            bio='Secret private studio bio',
            password='StrongPassword123!',
        )
        self.maya.profile.is_private = True
        self.maya.profile.save(update_fields=['is_private'])

        self.kai = User.objects.create_user(
            email='kai@vibecircle.app',
            username='kai.zen',
            display_name='Kai Zen',
            bio='Hardware synth producer',
            password='StrongPassword123!',
        )

        # Public post & private post
        self.pub_post = create_post(user=self.kai, content='Exploring #shaders and #synthwave')
        self.priv_post = create_post(
            user=self.kai,
            content='Private #shaders draft',
            visibility='private',
        )

        # Public reel with shared hashtag
        self.pub_reel = Reel.objects.create(
            user=self.kai,
            title='Shader Loop',
            caption='Realtime #shaders',
            video_file='/media/r.mp4',
            views_count=120,
        )
        tag, _ = ReelHashtag.objects.get_or_create(name='shaders')
        tag.reels_count = 1
        tag.save()
        self.pub_reel.hashtags.add(tag)

        # Public & Private communities
        self.pub_comm = create_community(owner=self.kai, name='Shader Collective', category='Design')
        self.priv_comm = create_community(
            owner=self.kai,
            name='Private Shader Vault',
            privacy='private',
        )

        self.alex_token = generate_jwt_tokens_for_user(self.alex)['access']
        self.maya_token = generate_jwt_tokens_for_user(self.maya)['access']

    def _auth(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_global_search_empty_invalid_and_category_endpoints(self):
        self._auth(self.alex_token)

        # Empty query handled cleanly
        empty_resp = self.client.get(reverse('search-global'))
        self.assertEqual(empty_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(empty_resp.data['data']['results']['users'], [])

        # Oversized query rejected
        long_q = 'a' * 101
        self.assertEqual(
            self.client.get(f"{reverse('search-global')}?q={long_q}").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Global search for "shaders" (case-insensitive)
        g_resp = self.client.get(f"{reverse('search-global')}?q=SHADERS")
        self.assertEqual(g_resp.status_code, status.HTTP_200_OK)
        res = g_resp.data['data']['results']
        self.assertEqual(len(res['posts']), 1)
        self.assertEqual(res['posts'][0]['id'], str(self.pub_post.id))
        self.assertEqual(len(res['reels']), 1)
        self.assertEqual(res['reels'][0]['id'], str(self.pub_reel.id))
        self.assertEqual(res['hashtags'][0]['name'], 'shaders')
        self.assertEqual(res['hashtags'][0]['total_count'], 3)

        # Community search excludes private community
        comm_resp = self.client.get(f"{reverse('search-communities')}?q=Shader")
        comm_slugs = [c['slug'] for c in comm_resp.data['data']['results']]
        self.assertIn('shader-collective', comm_slugs)
        self.assertNotIn('private-shader-vault', comm_slugs)

        # Hashtag search with # prefix
        ht_resp = self.client.get(f"{reverse('search-hashtags')}?q=%23shaders")
        self.assertEqual(ht_resp.data['data']['results'][0]['posts_count'], 2)
        self.assertEqual(ht_resp.data['data']['results'][0]['reels_count'], 1)

        # Suggestions & Discovery
        sugg = self.client.get(f"{reverse('search-suggestions')}?q=sha")
        self.assertEqual(sugg.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(sugg.data['data']['hashtags']), 1)

        disc = self.client.get(reverse('search-discovery'))
        self.assertEqual(disc.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(disc.data['data']['popular_posts']), 1)

    def test_private_bio_protection_and_blocked_user_filtering(self):
        self._auth(self.alex_token)

        # Searching for word inside Maya's private bio must NOT return Maya or expose bio
        bio_search = self.client.get(f"{reverse('search-users')}?q=Secret")
        self.assertEqual(bio_search.data['data']['pagination']['count'], 0)

        # Searching Maya by username returns Maya with empty bio (private)
        name_search = self.client.get(f"{reverse('search-users')}?q=maya")
        self.assertEqual(name_search.data['data']['pagination']['count'], 1)
        self.assertEqual(name_search.data['data']['results'][0]['bio'], '')

        # Block Kai -> Kai's user, posts, reels disappear from Alex's search
        self.client.post(reverse('social-block', kwargs={'user_id': self.kai.id}))
        self.assertEqual(
            self.client.get(f"{reverse('search-users')}?q=kai").data['data']['pagination']['count'],
            0,
        )
        self.assertEqual(
            self.client.get(f"{reverse('search-posts')}?q=shaders").data['data']['pagination']['count'],
            0,
        )
        self.assertEqual(
            self.client.get(f"{reverse('search-reels')}?q=shaders").data['data']['pagination']['count'],
            0,
        )

    def test_recent_searches_crud_and_banned_community_exclusion(self):
        self._auth(self.alex_token)
        recent_url = reverse('search-recent')

        # Save, list, delete one, clear all
        r1 = self.client.post(recent_url, {'query': '#shaders'}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        r2 = self.client.post(recent_url, {'query': 'Kai Zen'}, format='json')
        self.assertEqual(self.client.get(recent_url).data['data']['results'][0]['id'], r2.data['data']['id'])

        self.assertEqual(
            self.client.delete(
                reverse('search-recent-delete', kwargs={'search_id': r1.data['data']['id']})
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(self.client.delete(recent_url).data['data']['deleted'], 1)

        # Banned user cannot discover community
        self.client.post(reverse('communities-join', kwargs={'slug': 'shader-collective'}))
        remove_or_ban_member(
            community=self.pub_comm,
            actor=self.kai,
            target_user_id=self.alex.id,
            ban=True,
        )
        comm_resp = self.client.get(f"{reverse('search-communities')}?q=Shader")
        self.assertEqual(comm_resp.data['data']['pagination']['count'], 0)
