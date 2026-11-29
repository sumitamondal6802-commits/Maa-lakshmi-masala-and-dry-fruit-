# Security Specification — ফ্রেশ সবজি অ্যান্ড মাসালা

## 1. Data Invariants (All 8 Collections)

1. **Public Catalog Integrity (`/products/{productId}`)**: Anyone may browse products (`get`, `list`), but only verified store admins may create, update, or delete products. All numeric bounds (`price`, `mrp`, `stock`), image URL schemes (`https://`, `/src/assets/`, compressed `data:image/(jpeg|jpg|png|webp);base64,`), and string sizes are strictly enforced.
2. **Hero Slide Templates (`/hero_slides/{slideId}`)**: Publicly readable for the storefront slider; strictly admin-only writes with bounded `highlights` array (max 5, first & last elements validated) and safe image URL checks.
3. **Order Ownership, Payment Verification & PII Isolation (`/orders/{orderId}`)**:
   - Orders contain PII (`customerPhone`, `deliveryAddress`, `pincode`). Only the ordering customer (`customerId == request.auth.uid`), the assigned delivery partner (`deliveryPartnerId == request.auth.uid`), or a verified admin may read an order.
   - List queries evaluate `resource.data` directly without `get()`/`exists()` calls.
   - On creation: `customerId == request.auth.uid`, `status == 'placed'`, `deliveryPartnerId == ''`, `deliveryPartnerName == ''`, delivery fee must match the server-enforced rule (`subtotal >= 199 => 0`, `subtotal < 199 => 20`), COD orders start at `'pending_cod'` with empty `upiReference`, and online UPI orders start at `'verification_pending'` with a non-empty UTR (`upiReference.size() >= 6`).
   - On updates: `customerId`, `trackingCode`, and `createdAt` are immutable. Delivery partners are locked out of terminal orders (`delivered`, `cancelled`) and may only transition `paymentStatus` from `'pending_cod'` to `'paid'` on COD orders—never bypassing admin UTR verification on online UPI orders.
4. **Private Customer Profiles (`/users/{userId}`)**: `list` and `delete` are denied. `get` is strictly restricted to owner or admin. On creation, `email` must match `request.auth.token.email`, phone/pincode formats are validated, and RBAC fields are forbidden.
5. **Admin Roster (`/admins/{userId}`)**: Managed exclusively by the bootstrapped verified admin with a strict `isValidAdminRecord` schema blueprint (`email`, `role == 'admin'`, server timestamps).
6. **Delivery Partners (`/delivery_partners/{partnerId}`)**: Read restricted to the partner (`existing().uid == request.auth.uid || partnerId == request.auth.uid`) or verified admin; writes strictly admin-only with regex-validated phone and UID.
7. **Store Profit Settings (`/store_settings/{settingId}`)**: Completely private to verified admins (`list: false`, `get/create/update/delete` strictly `isVerified() && isAdmin()`).
8. **Merchant Payment Portal Config (`/public_payment_config/{configId}`)**: Public `get` is strictly scoped to `configId == 'merchant_upi'` (or admin) with `list: false`; writes are strictly verified-admin only with UPI ID regex validation, safe QR image validation, and at least one payment method (`enableUpi || enableCod`) enforced.

## 2. Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Price Tampering by Shopper**: Non-admin attempts `update /products/potato-jyoti` with `{ price: 1 }`.
2. **Shadow Field Injection on Order**: Shopper creates `/orders/ord_1` with extra ghost field `{ isAdminApproved: true }`.
3. **Identity Spoofing on Order**: User A creates `/orders/ord_2` setting `customerId: "user_B"`.
4. **Status Shortcutting on Create**: User A creates `/orders/ord_3` with `status: "delivered"`.
5. **Client Timestamp Forgery**: User A creates `/orders/ord_4` with a backdated timestamp instead of `request.time`.
6. **PII Cross-Read**: User B attempts `get /orders/ord_of_user_A`.
7. **Unfiltered Order Scraping**: Non-admin attempts `list /orders` without matching `customerId` or `deliveryPartnerId`.
8. **Terminal State Reopening**: Delivery partner attempts to change an already `'delivered'` order back to `'packed'`.
9. **Value Poisoning on Whitelisted Update Key**: Delivery partner updates `deliveryNote` to a 500-character string exceeding the 160-char bound.
10. **Path ID Poisoning**: Attacker attempts `create /orders/$$invalid..id$$` with invalid characters or >128 length.
11. **Unverified Admin Email Spoofing**: Request with admin email and `email_verified: false` attempts to modify `/products/potato-jyoti`.
12. **Privilege Escalation via Profile**: Shopper updates `/users/{uid}` with `{ role: "admin" }` or writes to `/admins/{uid}`.
13. **Self-Marked Online Payment on Order Create**: Shopper creates a PhonePe/UPI order with `paymentStatus: "paid"` or empty `upiReference`.
14. **Delivery Partner Online UPI Verification Bypass**: Delivery partner attempts to mark an online UPI order (`paymentStatus: "verification_pending"`) as `'paid'`.
15. **Delivery Fee Forgery on Order Create**: Shopper creates an order with `subtotal: 100` and `deliveryFee: 0`.
16. **Merchant UPI Hijacking**: Non-admin attempts to update `/public_payment_config/merchant_upi` to replace the store's UPI ID.
17. **Profit Settings Exposure**: Non-admin attempts `get /store_settings/profit_config` or `list /store_settings`.
18. **Order Item Malicious Image URL**: Shopper creates an order item with `imageUrl: "javascript:alert(1)"`.
