# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Product Integrity & Inventory Guard**: A product document must have valid SKU, positive price in cents, non-negative `stockCount`, and `finishes` bounded between 1 and 6 strings. Non-admin verified buyers can ONLY decrement `stockCount` atomically during checkout (1..10 units per purchase, `stockCount >= 0`) or increment `ratingSum`/`ratingCount` when creating a review; they cannot mutate `priceCents`, `sku`, `name`, or raise `stockCount`.
2. **Review Integrity & No PII Leak**: A review cannot exist without an existing `productId` in `/products/{productId}`, `authorId == request.auth.uid`, `email_verified == true`, `rating` in `[1..5]`, and `createdAt == request.time`. Public reviews never store email or shipping PII.
3. **Order & Line Item Ownership**: An order can only be created by a verified signed-in user with `userId == request.auth.uid`, initial status `'confirmed'`, tokenized payment last-4 digits (never raw PAN/CVV), and `createdAt == request.time`. Line items in `/orders/{orderId}/items/{itemId}` inherit ownership from the parent `/orders/{orderId}` via `get()` / `getAfter()`.
4. **PII Isolation**: `/orders` and `/users/{userId}/private/profile` are strictly unreadable (`get` and `list`) by any user other than the owner or verified store admin.
5. **Terminal State Locking**: Once an order reaches `'delivered'` or `'cancelled'`, non-admin updates are blocked.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Update on Product**: `{ "stockCount": 10, "priceCents": 1, "updatedAt": "SERVER_TIME" }` by non-admin -> `PERMISSION_DENIED`.
2. **Inventory Inflation Attack**: `{ "stockCount": 999, "updatedAt": "SERVER_TIME" }` by non-admin -> `PERMISSION_DENIED`.
3. **Review Author Spoofing**: `{ "productId": "reference-r1", "authorId": "victim_uid", "rating": 5, ... }` -> `PERMISSION_DENIED`.
4. **Orphan Review Creation**: `{ "productId": "nonexistent-sku", "authorId": "attacker_uid", ... }` -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: Review or Order creation with `email_verified: false` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Review or Order with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
7. **Order Cross-Tenant Read (`get` / `list`)**: Attacker reading `/orders/victim_order` or listing `/orders` without `userId == request.auth.uid` -> `PERMISSION_DENIED`.
8. **Order Status Escalation**: Buyer updating `/orders/{id}` from `'confirmed'` to `'delivered'` -> `PERMISSION_DENIED`.
9. **Terminal Order Mutation**: Updating an order whose `status == 'cancelled'` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Document ID > 128 chars or containing `../` or `$` -> `PERMISSION_DENIED`.
11. **PII Profile Cross-Read**: Reading `/users/victim_uid/private/profile` as another signed-in user -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Writing `/admins/{attacker_uid}` as a non-admin user -> `PERMISSION_DENIED`.
