# B3) Auditability & Traceability (The Original Root Topic)

## B3.0 الهدف
أي قرار مهم في المنصة لازم يكون “قابل للتفسير” و”قابل للتتبع”.

---

## B3.1 Order Events Log
Checklist:
- [ ] كل Transition يولد Event
- [ ] actor_type/actor_id محفوظين
- [ ] payload فيه old/new values + reasons
- [ ] idempotency keys عند الحاجة

## B3.2 Pricing Decision Trace
Checklist:
- [ ] pricing_source محفوظ (SPECIAL/SEASONAL/RELATIONSHIP/DEFAULT)
- [ ] matched_range_id محفوظ
- [ ] snapshot يمنع تذبذب الأسعار بعد submission

## B3.3 Trust Calculation Trace
Checklist:
- [ ] metrics_json محفوظة
- [ ] trust_daily snapshots
- [ ] ability to explain score breakdown

## B3.4 Actor Attribution
Checklist:
- [ ] كل تعديل حساس مرتبط بمستخدم
- [ ] admin overrides موثقة

## B3.5 Replay & Forensics
Checklist:
- [ ] القدرة على بناء timeline لطلب
- [ ] القدرة على إثبات “ليه اتعلق المصنع”
- [ ] القدرة على إثبات “ليه السعر ده اتحسب”

---

## Notes / Findings Template
- **Finding:**  
- **Evidence (event_id/row):**  
- **Impact:**  
- **Fix:**
