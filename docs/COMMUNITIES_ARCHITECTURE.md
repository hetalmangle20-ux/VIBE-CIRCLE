# Communities Architecture & Post Integration

## 1. Role Hierarchy (`CommunityMember`)
- **Owner (`rank=4`):** Full control—manage admins/moderators, update settings, deactivate community. Cannot be removed, banned, or demoted.
- **Admin (`rank=3`):** Update community metadata/media, review join requests, remove/ban moderators and members. Cannot modify owner or promote self.
- **Moderator (`rank=2`):** Review join requests, remove/ban regular members.
- **Member (`rank=1`):** View community content and publish posts.

## 2. Post Integration Design (`posts.Post.community`)
- Added a nullable `community` foreign key (`on_delete=models.SET_NULL`, `null=True`, `blank=True`) to `posts.Post`.
- **Personal Posts:** `community=None` — completely unaffected.
- **Community Deactivation:** Setting `Community.is_active=False` (or deleting a community) never deletes users' unrelated personal posts.
- **Private Community Isolation:** `posts/selectors.py` excludes private-community posts from the global `HomePage` feed and enforces active `CommunityMember` membership on `GET /api/v1/posts/{id}/`.
