# Vibe Circle: Creator Analytics Implementation Status (Phase 14.3)

**Date:** 2026-12-16  

---

## 1. Calculation Rules (`GET /api/v1/profiles/me/analytics/?range=7d|30d|90d`)

| Metric | Type | Source & Status |
| :--- | :--- | :--- |
| `followers_count` | **Lifetime** | `Profile.followers_count` (**Implemented & Tested**) |
| `followers_gained` | **Period** | `Follow.objects.filter(following=user, created_at__gte=since).count()` (**Implemented & Tested**) |
| `posts_count`, `reels_count` | **Period** | `Post` / `Reel` with `is_deleted=False, created_at__gte=since` (**Implemented & Tested**) |
| `total_likes` | **Period** | Timestamped `PostLike` + `ReelLike` (`created_at__gte=since`) (**Implemented & Tested**) |
| `total_comments` | **Period** | Timestamped `PostComment` + `ReelComment` (`is_deleted=False, created_at__gte=since`) (**Implemented & Tested**) |
| `total_shares` | **Period** | Timestamped `PostShare` + `ReelShare` (`created_at__gte=since`) (**Implemented & Tested**) |
| `total_saves` | **Period** | Timestamped `PostSave` + `ReelSave` (`created_at__gte=since`) (**Implemented & Tested**) |
| `total_reel_views` | **Period** | Timestamped `ReelView` (`created_at__gte=since`) (**Implemented & Tested**) |
| `engagement_rate` | **Period** | `(total_likes + total_comments + total_shares + total_saves) / total_reel_views * 100` when `total_reel_views > 0`, else `null` (**Implemented & Tested**) |
| `top_content` | **Lifetime per-item** | Top 10 `Post` & `Reel` sorted by lifetime `likes_count + comments_count + shares_count` (**Implemented**) |
| `profile_views` | **Unavailable** | `null` (`"Not tracked"` in UI) — no `ProfileVisit` model exists (**Not Implemented**) |
| `post_reach` | **Unavailable** | `null` (`"N/A"` in UI) — no `PostImpression` model exists (**Not Implemented**) |
