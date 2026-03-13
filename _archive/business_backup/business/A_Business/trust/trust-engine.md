# A4) Trust & Accountability Correctness — Trust Engine

> المراجع:  
> - ملخص: fileciteturn0file8  
> - تفصيل “ممل”: fileciteturn0file10  
> - Full detail: fileciteturn0file7  

## A4.0 Scope
- Trust Score علني + Breakdown
- Ratings متعددة الأبعاد
- Complaints vs Support (قبل الطلب/بعده)
- Verified complaints فقط تؤثر
- Violations & Progressive suspension
- قواعد البائع الجديد (عدم الظلم)

---

## A4.1 Trust Signals Definition
Checklist:
- [ ] Ratings (بعد اكتمال الطلب)
- [ ] Operational metrics (completion, SLA)
- [ ] Verified complaints (فقط)
- [ ] Anti-gaming قواعد مبدئية

### Buyer Trust Signals (from A1.2 abuse protection analysis)
Buyer behavior during order lifecycle feeds into trust score:

| Signal | Metric | Impact |
|--------|--------|--------|
| Non-payment rate | % of orders reaching APPROVED but ending EXPIRED/CANCELLED | High = lower trust |
| Cancellation after APPROVED | Count of buyer cancellations post-approval | Repeated = flag |
| Negotiation abandonment | Deleting agreed quotations from cart | Trust mark per incident |
| Payment rejection rate | % of PAYMENT_REJECTED attempts | Indicates careless/fraudulent payment |
| Response time | Time to accept/reject partial approvals | Slow = lower trust |

### Score-Based Automatic Tightening (from A1.2 analysis)
When buyer trust drops, system automatically adjusts:
- Reduce `payment_window_hours` for low-trust buyers (e.g., 50% of seller's setting)
- Reduce `max_open_orders` limit for low-trust buyers
- Future: require deposit/advance payment for low-trust buyers (Phase Y)
- Future: additional verification step before checkout for restricted buyers

> Note: Thresholds and formulas to be defined when A4 is fully designed. Non-payer hard policy (S15-S17) already implemented in A1.2.

---

## A4.2 Ratings Model (Multi-dimension)
Checklist:
- [ ] التقييم مرتبط بطلب مكتمل/مغلق
- [ ] Buyer فقط يقيّم
- [ ] dimensions تظهر فقط عند تحقق شروطها (مثلاً dispute resolution)

---

## A4.3 Complaints vs Support
Checklist:
- [ ] قبل الطلب: Support/Issue لا يؤثر
- [ ] أثناء/بعد الطلب: Complaint مرتبطة بـ order_id
- [ ] إغلاق complaint ينتج VERIFIED/REJECTED

---

## A4.4 Verified Complaints Logic
Checklist:
- [ ] التأثير فقط عند VERIFIED=true
- [ ] مسار مراجعة/تحقق واضح (admin/rules)
- [ ] أثر الشكوى يظهر في metrics + penalties

---

## A4.5 Violations Model
Checklist:
- [ ] violation types معرفة (SLA breach, abuse report, etc.)
- [ ] severity levels
- [ ] windows (30/90 يوم) للتجميع

---

## A4.6 Progressive Suspension Rules
Checklist:
- [ ] Warning → Soft block → Temp suspension → Permanent
- [ ] بدون غرامات مالية (حسب اتفاقنا)
- [ ] قابل للتفسير (Explainable)

---

## A4.7 New Seller Fairness Rules
Checklist:
- [ ] Threshold قبل إظهار score النهائي
- [ ] “Under Evaluation” logic
- [ ] عدم دفن الجديد كليًا (يؤثر على Ranking لاحقًا)

---

## Notes / Findings Template
- **Finding:**  
- **Where:** (signal/metric/policy)  
- **Impact:**  
- **Fix:**  
- **Owner:**
