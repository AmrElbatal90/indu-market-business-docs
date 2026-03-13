# A3) Pricing Logic Correctness — Pricing Engine

> المراجع:  
> - ملخص: fileciteturn0file5  
> - تفصيل Data/Algorithm: fileciteturn0file6  
> - Full detailed: fileciteturn0file2  

## A3.0 Scope
- Price Lists / Ranges / Relationship pricing / Seasonal
- Priority algorithm (ليس الأرخص تلقائيًا)
- Snapshot عند إرسال الطلب
- Contract override أثناء التفاوض
- قواعد عرض السعر على Product Card

---

## A3.1 Price List Structure
Checklist:
- [ ] قوائم الأسعار scoped بالمصنع
- [ ] ربط product/variant بالقوائم
- [ ] دعم موسم (start/end) للقوائم الموسمية

---

## A3.2 Range / Tier Rules
Checklist:
- [ ] min/max qty + unit_price
- [ ] التعامل مع max NULL (infinite)
- [ ] سياسة gaps (رفض / سماح) واضحة

---

## A3.3 Pricing Priority Rules (Global, Deterministic)
Checklist:
- [ ] سلم أولوية ثابت: SPECIAL > SEASONAL > RELATIONSHIP > DEFAULT (أو ما تقررونه)
- [ ] اختيار أول مرشح مطابق للأولوية (ليس الأرخص)
- [ ] تخزين pricing_source مع القرار

---

## A3.4 Buyer-Seller Relationship Impact
Checklist:
- [ ] relationship يحدد price_list_id أو نوع سعر (wholesale)
- [ ] validity window للعلاقة (from/to)

---

## A3.5 Snapshot Rules
Checklist:
- [ ] Snapshot عند Order Submission (original)
- [ ] Snapshot بعد التفاوض (negotiated)
- [ ] snapshot يمنع تغير السعر بسبب تعديل قوائم الأسعار بعد الإرسال

---

## A3.6 Negotiated Price Overrides
Checklist:
- [ ] يسمح بسعر خارج الرينج كـ Contract Override
- [ ] لازم يبقى موثق (offer versions + acceptance)

---

## A3.7 Product Card Price Semantics (UI Contract)
Checklist:
- [ ] “Starting From” مع كمية الوصول
- [ ] MOQ + سعره
- [ ] لا تعرض سعر “يوهم” المستخدم (مثلاً أرخص tier بعيد جدًا)

---

## Notes / Findings Template
- **Finding:**  
- **Where:** (rule/tier/priority/ui contract)  
- **Impact:**  
- **Fix:**  
- **Owner:**
