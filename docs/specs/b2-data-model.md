# B2) Data Model Integrity

## B2.1 Order & Payment Tables
Checklist:
- [ ] order header + lines
- [ ] offers/counter offers versioning
- [ ] payment entity مستقل
- [ ] reason codes محفوظة

## B2.2 Pricing Tables
Checklist:
- [ ] price_lists / price_list_products / ranges
- [ ] buyer_relationships
- [ ] special_prices (optional)

## B2.3 Trust & Violations Tables
Checklist:
- [ ] `ratings` table: rating_id, order_id, buyer_id, seller_id, rd_1 through rd_5 (integer 1-5), rd_6 (nullable integer), text_review, text_status (VISIBLE/HIDDEN/INVALIDATED), seller_reply_text, seller_reply_at, admin_action, admin_action_by, created_at. Unique constraint: one per order_id + buyer_id (RE-5, A4.2)
- [ ] `complaints` table: complaint_id, order_id, buyer_id, primary_category (QUALITY/ACCURACY/DELIVERY/COMMUNICATION/PAYMENT), secondary_category (nullable), description, desired_resolution, status (OPEN/UNDER_REVIEW/VERIFIED/REJECTED/CLOSED_INSUFFICIENT), created_at, updated_at. FK: order_id → orders, buyer_id → users
- [ ] `complaint_evidence` table: evidence_id, complaint_id, file_path, file_type, file_size, uploaded_at. FK: complaint_id → complaints. Max S42 files, max S43 MB each
- [ ] `complaint_decisions` table: decision_id, complaint_id, admin_id, decision (VERIFIED/REJECTED/CLOSED_INSUFFICIENT), severity_tag (MINOR/STANDARD/SEVERE, nullable — VERIFIED only), rejection_reason (nullable — REJECTED only), resolution_action (nullable — VERIFIED only), evidence_reviewed (array of evidence_ids), admin_notes, decision_timestamp, time_to_pickup_hours, time_to_decision_hours. FK: complaint_id → complaints, admin_id → admins (A4.4)
- [ ] `violations` table: violation_id (UUID), user_id (FK → users), user_type (SELLER/BUYER), violation_type (V-S1 to V-S9 or V-B1 to V-B5), severity (LOW/MEDIUM/HIGH/SEVERE), related_order_id (FK nullable → orders), related_complaint_id (FK nullable → complaints), evidence_ids (array), admin_id (FK → admins), admin_description, user_visible_reason, created_at, suspension_action_taken (nullable). Per A4.5
- [ ] `trust_current` table: user_id, user_type, overall_score (0-100), reliability_score, responsiveness_score, honesty_score, quality_score (seller categories), payment_reliability_score, commitment_score, buyer_responsiveness_score (buyer categories), confidence_margin, last_updated, order_count. Per A4.1
- [ ] `trust_daily` snapshot table: same fields as trust_current + snapshot_date. One row per user per day. Historical tracking per A4.1/B1.5
- [ ] `user_account_status` table: user_id, current_level (ACTIVE/WARNING/SOFT_BLOCK/TEMP_SUSPENDED/PERMANENTLY_SUSPENDED), level_set_at, level_expires_at, set_by_admin_id, triggering_violation_id. Per A4.6
- [ ] `suspension_history` table: id, user_id, from_level, to_level, changed_at, reason, admin_id, violation_id. Per A4.6

## B2.4 Referential Integrity
Checklist:
- [ ] FK صحيح + ON DELETE policy واضحة
- [ ] unique constraints تمنع duplication
- [ ] tenant scoping columns موجودة

## B2.5 Snapshot & Versioning
Checklist:
- [ ] pricing snapshot محفوظ على order_line
- [ ] offer versions محفوظة
- [ ] trust_current: updated in real-time by signal events (internal counter, not exposed to external consumers)
- [ ] trust_daily snapshot: same schema as trust_current with snapshot_date, recalculated nightly. Canonical score consumed by Search/Ranking, seller profiles, and tightening rules (A4.1). Both tables follow the same schema — trust_daily adds snapshot_date

---

## Notes / Findings Template
- **Finding:**
- **Table/Constraint:**
- **Impact:**
- **Fix:**
