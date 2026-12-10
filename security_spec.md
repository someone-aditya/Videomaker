# Security Specification & Payload-First TDD — videomaker

## 1. Data Invariants
1. **Owner Isolation**: Every `VideoProject`, `CustomAvatar`, `VideoSeries`, and `ScheduledPost` belongs strictly to a single `ownerId` equal to `request.auth.uid`. Cross-user reads, list queries, updates, or deletes are unconditionally denied.
2. **User Profile Privacy**: `/users/{userId}` can only be read or written by the authenticated user where `userId == request.auth.uid`. No PII (`email`, `phone`) is stored in shared collections.
3. **Immutable Ownership & Temporal Integrity**: `ownerId` (or `uid`) and `createdAt` are immutable once written. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Bounded Arrays & Strings**: Every string field enforces strict `.size()` bounds and every array (`scenes <= 30`, `targetPlatforms <= 5`, `episodes <= 20`) enforces `.size()` bounds to prevent Denial of Wallet attacks.
6. **Strict Key Allowlisting**: Create requires exact `hasAll` + `hasOnly` key checks; updates use action-based `affectedKeys().hasOnly(...)` gates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: `create /videos/v1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `create /videos/v1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: `create /videos/v1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: `create /avatars/a1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: `create /videos/abc$invalid_id_with_1600_chars` -> `PERMISSION_DENIED`.
6. **Cross-User List Scraping**: `list /videos` without `where('ownerId', '==', auth.uid)` -> `PERMISSION_DENIED`.
7. **Cross-User Read**: `get /series/s_victim` by `"attacker_uid"` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: `create /schedules/sch1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Owner Transfer on Update**: `update /videos/v1` modifying `ownerId` -> `PERMISSION_DENIED`.
10. **Unbounded Array Bomb**: `create /videos/v1` with `scenes` array of 500 elements -> `PERMISSION_DENIED`.
11. **Value Type Poisoning on Update**: `update /schedules/sch1` setting `status: 12345` or `videoTitle` > 180 chars -> `PERMISSION_DENIED`.
12. **PII / Profile Cross-Read**: `get /users/victim_uid` by `"attacker_uid"` -> `PERMISSION_DENIED`.
