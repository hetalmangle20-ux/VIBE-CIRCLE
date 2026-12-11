# Database Schema (Implemented Tables)

Database Engine: MySQL / MariaDB (`utf8mb4`, `STRICT_TRANS_TABLES`) via Django ORM.

## Phase 1 — `apps.accounts`

### 1. `accounts_user` (`apps.accounts.models.User`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | Inherited from `BaseModel` |
| `password` | `varchar(128)` | Not Null | Django PBKDF2/Argon2 hash |
| `last_login` | `datetime(6)` | Nullable | Updated on login/refresh |
| `is_superuser` | `bool` | Not Null, default `False` | From `PermissionsMixin` |
| `email` | `varchar(255)` | Unique, Indexed | `USERNAME_FIELD`, normalized lowercase |
| `username` | `varchar(30)` | Unique, Indexed | Regex `^[a-zA-Z0-9._]{3,24}$`, lowercase |
| `display_name` | `varchar(80)` | Not Null | Display name |
| `bio` | `longtext` | Default `''` | Basic bio |
| `avatar_url` | `varchar(500)` | Default `''` | Avatar URL |
| `is_email_verified` | `bool` | Indexed, default `False` | Email verification status |
| `email_verified_at` | `datetime(6)` | Nullable | Verification timestamp |
| `is_active` | `bool` | Indexed, default `True` | Account activation status |
| `deactivated_at` | `datetime(6)` | Nullable | Deactivation timestamp |
| `is_staff` | `bool` | Default `False` | Admin staff flag |
| `created_at` | `datetime(6)` | Indexed, auto_now_add | From `BaseModel` |
| `updated_at` | `datetime(6)` | auto_now | From `BaseModel` |

Composite Indexes: `idx_user_email_active (email, is_active)`, `idx_user_username_active (username, is_active)`.

### 2. `accounts_email_verification` (`apps.accounts.models.EmailVerificationToken`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | `ON DELETE CASCADE`, Indexed | Owning user |
| `token_hash` | `varchar(64)` | Unique, Indexed | SHA-256 hex digest of raw token |
| `expires_at` | `datetime(6)` | Indexed | Expiry timestamp (24h) |
| `is_used` | `bool` | Indexed, default `False` | Single-use guard |
| `used_at` | `datetime(6)` | Nullable | Consumption timestamp |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_email_verif_user_used (user_id, is_used)`.

### 3. `accounts_password_reset` (`apps.accounts.models.PasswordResetToken`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | `ON DELETE CASCADE`, Indexed | Owning user |
| `token_hash` | `varchar(64)` | Unique, Indexed | SHA-256 hex digest of raw token |
| `expires_at` | `datetime(6)` | Indexed | Expiry timestamp (30m) |
| `is_used` | `bool` | Indexed, default `False` | Single-use guard |
| `used_at` | `datetime(6)` | Nullable | Consumption timestamp |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_pwd_reset_user_used (user_id, is_used)`.

## Phase 2 — `apps.profiles`

### 4. `profiles_user_profile` (`apps.profiles.models.UserProfile`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | Unique (`OneToOne`), `ON DELETE CASCADE` | Linked 1:1 to `accounts.User` |
| `cover_image_url` | `varchar(500)` | Default `''` | Stored media path or URL |
| `website` | `varchar(300)` | Default `''` | External website URL |
| `location` | `varchar(100)` | Default `''` | User location |
| `role_title` | `varchar(60)` | Default `''` | Creator role label (e.g. `Visual Creator`) |
| `is_verified` | `bool` | Indexed, default `False` | Verified badge flag |
| `is_private` | `bool` | Indexed, default `False` | Private profile visibility toggle |
| `is_online` | `bool` | Default `False` | Online status |
| `show_activity_status` | `bool` | Default `True` | Privacy toggle for online status |
| `followers_count` | `int unsigned` | Default `0` | Cached followers count |
| `following_count` | `int unsigned` | Default `0` | Cached following count |
| `posts_count` | `int unsigned` | Default `0` | Cached posts count |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_profile_priv_verif (is_private, is_verified)`.
