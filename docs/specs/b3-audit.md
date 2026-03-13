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
- [ ] `price_source` (LISTED/NEGOTIATED) + `price_resolution_source` (CONTRACT/PROMOTIONAL/RELATIONSHIP/DEFAULT) محفوظ — per A3.5 and A1.4
- [ ] matched_range_id محفوظ
- [ ] snapshot يمنع تذبذب الأسعار بعد submission

## B3.3 Trust Calculation Trace
Checklist:
- [ ] metrics_json محفوظة
- [ ] trust_daily snapshots
- [ ] ability to explain score breakdown

> **A4 explainability contract**: A4.1 declares that every trust score must be "explainable" (score breakdown by signal/weight). A4.6 requires that every suspension action includes a human-readable explanation referencing the specific violations. When B3 is expanded, the following audit requirements from A4 must be formalized:
> - Trust score recalculation must log: input signals, weights applied, previous score, new score, delta reason
> - Complaint verification (A4.4) must log: evidence reviewed, seller response, admin decision rationale, severity tag justification
> - Violation creation (A4.5) must log: trigger source (complaint ID / admin observation), severity, linked evidence
> - Suspension ladder changes (A4.6) must log: current level, new level, triggering violation(s), active order impact actions taken
> - Appeal decisions (A4.4) must log: original decision, appeal reasoning, different-admin reviewer, outcome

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
