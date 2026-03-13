# B1) Architecture & Boundaries

> مرجع العلاقات بين المحركات: fileciteturn0file12 fileciteturn0file9 fileciteturn0file4

## B1.1 Core Engines Separation
Checklist:
- [ ] State Machine لا “يعتمد” على Trust Engine
- [ ] Trust Engine يقرأ نتائج/أحداث State Machine
- [ ] Pricing Engine يُستدعى في نقاط محددة (display/submission/negotiation)

## B1.2 Dependency Direction Rules
- UI → Application → Domain → Persistence
- ممنوع: Trust يغير Order state
- مسموح: Trust يفرض Soft block عبر Policy layer (قرار إداري واضح)

## B1.3 Event-Driven Boundaries
Checklist:
- [ ] OrderEvents table (أو event log) كمصدر تشغيل
- [ ] internal domain events حتى بدون message broker

## B1.4 No Circular Dependencies
Checklist:
- [ ] مفيش Service يستدعي Service في Engine آخر بشكل متبادل
- [ ] shared contracts في module مستقل

## B1.5 Future Features Isolation
Checklist:
- [ ] Feature flags للبوابة Y
- [ ] Ranking/Search يعتمد على trust_daily score وليس real-time volatile

---

## Notes / Findings Template
- **Finding:**  
- **Where (module/service):**  
- **Impact:**  
- **Fix:**
