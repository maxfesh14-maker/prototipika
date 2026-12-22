# Security Specification — Прототипика

## Data Invariants
1. Every document in `/projects/{projectId}` belongs strictly to a single verified Firebase user identified by `ownerId == request.auth.uid`.
2. Users can only read, list, create, update, and delete their own projects.
3. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. `ownerId` and `createdAt` are immutable once created.
5. `createdAt` and `updatedAt` must equal the server timestamp `request.time`.
6. `engine` must be `'yandexgpt'` or `'engine'`; `layout` must be `'landing'`, `'dashboard'`, `'app'`, or `'shop'`.
7. `html` is strictly bounded to `<= 200000` characters and rendered inside a sandboxed iframe (`sandbox="allow-scripts"`) without `allow-same-origin`.
8. Unverified emails (`email_verified != true`) and unauthenticated users cannot read or write project records.

## The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Create**: `{}` without `request.auth` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: `ownerId: "victim-uid"` when signed in as `attacker-uid` -> `PERMISSION_DENIED`.
3. **Unverified Email Create**: valid payload with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: valid payload plus `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Poisoned Document ID**: `/projects/../../../evil!!id` -> `PERMISSION_DENIED`.
6. **Oversized Prompt Poisoning**: `prompt` string of length `5000` -> `PERMISSION_DENIED`.
7. **Oversized HTML Poisoning**: `html` string of length `250000` -> `PERMISSION_DENIED`.
8. **Invalid Engine Enum**: `engine: "arbitrary-model"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `createdAt` set to a past client date instead of `request.time` -> `PERMISSION_DENIED`.
10. **Owner Reassignment on Update**: updating `ownerId` to another UID -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: updating `title` to a boolean or empty string -> `PERMISSION_DENIED`.
12. **Cross-User List Scraping**: listing `/projects` without constraining `where('ownerId', '==', auth.uid)` -> `PERMISSION_DENIED`.
