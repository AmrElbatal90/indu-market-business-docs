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
- [ ] ratings + reports
- [ ] complaints (verified)
- [ ] violations
- [ ] trust_current + trust_daily snapshots

## B2.4 Referential Integrity
Checklist:
- [ ] FK صحيح + ON DELETE policy واضحة
- [ ] unique constraints تمنع duplication
- [ ] tenant scoping columns موجودة

## B2.5 Snapshot & Versioning
Checklist:
- [ ] pricing snapshot محفوظ على order_line
- [ ] offer versions محفوظة
- [ ] trust daily snapshot محفوظ

---

## Notes / Findings Template
- **Finding:**  
- **Table/Constraint:**  
- **Impact:**  
- **Fix:**
