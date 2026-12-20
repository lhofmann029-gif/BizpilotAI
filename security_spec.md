# BizPilot AI — Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId`.
2. Every document under `/users/{userId}/vault/{itemId}` belongs strictly to the authenticated owner (`request.auth.uid == userId` AND `ownerId == request.auth.uid`), and the parent `/users/{userId}` document must exist.
3. No unauthenticated user may read, list, create, update, or delete any user document or vault item.
4. No user may read, list, or mutate another user's `/users/{otherUid}` document (containing email PII) or `/users/{otherUid}/vault` subcollection.
5. `uid` on `/users/{userId}`, `ownerId` on `/users/{userId}/vault/{itemId}`, and `createdAt` on all documents are immutable after creation.
6. All string lengths, array sizes, enum values, document IDs, and server timestamps (`request.time`) are strictly validated on create and update.

## 2. Adversarial "Dirty Dozen" Payloads
1. **Unauthenticated read** of `/users/alice`.
2. **Cross-user PII read** by `bob` on `/users/alice` (contains `email`).
3. **Cross-user vault list** by `bob` on `/users/alice/vault`.
4. **Identity spoofing on create**: `bob` creates `/users/bob` with `uid: "alice"`.
5. **Vault owner spoofing**: `bob` creates `/users/bob/vault/v1` with `ownerId: "alice"`.
6. **Shadow/ghost field injection**: `alice` writes extra key `isAdmin: true` to `/users/alice`.
7. **Invalid document ID poisoning**: `alice` writes `/users/alice/vault/bad$id!@#` or >128 chars.
8. **Credits out-of-bounds poisoning**: `alice` updates `creditsRemaining: 9999` or `-5`.
9. **Array overflow poisoning**: `alice` writes 100 items in `businessProfiles` (max allowed is 3).
10. **Client-forged timestamp**: `alice` creates or updates with `createdAt: Timestamp(2020)` instead of `request.time`.
11. **Mutating immutable `createdAt` or `uid`**: `alice` modifies `createdAt` or `uid` on update.
12. **Vault content bomb**: `alice` writes a 100KB `content` string (>20,000 char cap).
