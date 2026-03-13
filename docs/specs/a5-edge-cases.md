# A5) Business Edge Cases Coverage

## A5.0 الهدف
التأكد أن السيناريوهات الواقعية “المنتشرة” لا تكسر النظام.

---

## A5.1 Seller Non-response
- [x] no-response on submitted within SLA → A1.11 (S11/S6 escalation chain), A2.3 (seller verification SLA)
- [x] no-response on payment confirmation within SLA → A2.3, A2.5 (T-30a force-confirm as last resort)
- [x] escalation path exists → A2.5 (admin investigation process, T-30a/b/c actions)

## A5.2 Buyer Cancellation Scenarios
- [ ] cancel before review — see A1.7 buyer cancellation rules (free cancel at SUBMITTED/UNDER_REVIEW)
- [ ] cancel after approval (policy) — see A1.7 (trust signal BT-2, A4.1), A1.9 non-payer counter
- [ ] abuse prevention — covered by A1.9 S15/S16 non-payer policy + A4.1 buyer tightening

## A5.3 Price Disputes
- [ ] mismatch between displayed and snapshot handled — partially covered by A3.5 snapshot rules (price frozen at checkout) and A1.2 pre-checkout price revalidation with buyer warning (A1.2 check #10, per resolved GAP 75). If buyer still feels misled, they file under ACCURACY or COMMUNICATION complaint category in A4.3
- [ ] negotiation override traceable

## A5.4 Payment Disputes
- [x] proof invalid → A2.2 (upload constraints: JPG/PNG/PDF, 5MB, 1-3 files)
- [x] seller rejects with reason → A2.2 (6 rejection codes: WRONG_AMOUNT, WRONG_ACCOUNT, UNREADABLE_PROOF, DUPLICATE_RECEIPT, EXPIRED_RECEIPT, OTHER)
- [x] retry and expiry policies → A2.2 (payment_attempts, timer resets fully, max attempts → escalation T-34 → A2.5 admin actions T-30a/b/c)

## A5.5 Partial Fulfillment
- [ ] partial approval → child order rules exist — see A1.6 (single order approach), A4.1 BT-4/BT-5 signals
- [ ] partial shipment policy (future) doesn't break model

## A5.6 Abuse & Gaming Scenarios
- [x] report abuse (trust) — covered by A4.1 AG-1 through AG-6 (self-rating, rating bombing, wash trading, complaint abuse, score manipulation, rating timing) and A4.5 V-S7/V-B4 violations
- [x] spam negotiation — covered by A4.1 ST-13 (negotiation non-response) and A1.1 cooldown/limits (`max_active_negotiations`, `negotiation_cooldown_days`)
- [ ] fake orders (future flags) — partially covered by AG-3 (wash trading detection). Remaining items deferred
- [x] existing seller creates new account for fresh start — covered by A4.7 edge case + AG-1 same-organization detection

---

## Findings Template
- **Scenario:**  
- **Observed behavior:**  
- **Expected behavior:**  
- **Fix:**
