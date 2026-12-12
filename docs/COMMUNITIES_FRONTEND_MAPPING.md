# Communities Frontend-to-Backend Mapping

## 1. Frontend Audit Result
A full search of `frontend/src/` confirmed that **no Communities pages, routes, or UI components currently exist** in the frontend codebase.

Accordingly, `backend/apps/communities/` is implemented as a modular, backend-ready API adhering to Vibe Circle's `/api/v1/` conventions and reusing `accounts.User`, `posts.Post`, `apps.core.storage`, and `apps.core.pagination` without inventing unnecessary tables.

## 2. Planned UI-to-API Mapping (For Future Frontend Integration)

| Planned UI Feature | Backend Endpoint | Models & Permissions |
| :--- | :--- | :--- |
| **Browse / Search Communities** | `GET /api/v1/communities/?search=&category=&privacy=` | `communities_community`; `AllowAny` (active public + user's private communities) |
| **Create Community** | `POST /api/v1/communities/` | `communities_community`, `communities_community_member` (`owner`); `IsAuthenticated` |
| **Community Detail / Edit / Deactivate** | `GET / PATCH / DELETE /api/v1/communities/{slug}/` | `communities_community`; `IsCommunityAdminOrOwner` (PATCH), `IsCommunityOwner` (DELETE) |
| **Upload Avatar / Cover** | `POST /api/v1/communities/{slug}/media/` | `communities_community`; `IsCommunityAdminOrOwner` |
| **Join / Leave Community** | `POST /api/v1/communities/{slug}/join/`, `POST /api/v1/communities/{slug}/leave/` | `communities_community_member`, `communities_community_join_request` |
| **Members & Role Management** | `GET /api/v1/communities/{slug}/members/`, `POST .../members/{user_id}/remove/`, `POST .../members/{user_id}/role/`, `POST .../members/{user_id}/ban/` | `communities_community_member`; role-enforced (`owner`/`admin`/`moderator`) |
| **Private Join Requests** | `GET /api/v1/communities/{slug}/requests/`, `POST .../approve/`, `POST .../reject/` | `communities_community_join_request`; `owner`/`admin`/`moderator` |
| **Community Feed & Publish Post** | `GET / POST /api/v1/communities/{slug}/posts/` | Reuses `posts.Post` (`community` FK); active member required for private communities |
