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

> **A4 references this rule**: A4.1 (Trust Engine) states that trust tightening (e.g., SOFT_BLOCK) never directly changes order states — it only applies restrictions via a Policy layer. A4.6 (Progressive Suspension) relies on the same principle: suspension blocks new orders but does NOT cancel existing ones (A1.11 owns that logic). When B1 is expanded to full specification, these A4 contracts must be validated:
> - Trust Engine reads Order events (allowed) but never writes Order state (forbidden)
> - Suspension status is checked at order creation time via Policy layer
> - Active order handling during suspension is delegated to A1.11 (State Machine owns transitions)

## B1.3 Event-Driven Boundaries
Checklist:
- [ ] OrderEvents table (أو event log) كمصدر تشغيل
- [ ] internal domain events حتى بدون message broker

> **Trust Engine event consumption contracts (A4.1 Integration Points):** When the event bus is specified, these event types must be formalized: order_state_history transitions, line state changes (with previous_line_state), negotiation expired_reason, non-payer counter breaches, partial approval buyer responses, payment events (proof submissions, rejections, admin T-30a/b/c resolutions), rating submissions, complaint verification outcomes, and PRICING_ERROR events from A3.5.

## B1.4 No Circular Dependencies
Checklist:
- [ ] مفيش Service يستدعي Service في Engine آخر بشكل متبادل
- [ ] shared contracts في module مستقل

## B1.5 Future Features Isolation
Checklist:
- [ ] Feature flags للبوابة Y
- [ ] Ranking/Search يعتمد على trust_daily score وليس real-time volatile. trust_daily is consumed by Ranking/Search per A4.7 New Seller Fairness (middle-band default placement, boost for S53 days at S54 equivalent score, linear decay over another S53 period) and A4.1 seller tightening (ranking penalty via S29). Search service reads trust_daily, never trust_realtime

---

## Notes / Findings Template
- **Finding:**  
- **Where (module/service):**  
- **Impact:**  
- **Fix:**
