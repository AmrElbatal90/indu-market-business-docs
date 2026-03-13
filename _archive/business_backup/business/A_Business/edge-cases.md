# A5) Business Edge Cases Coverage

## A5.0 الهدف
التأكد أن السيناريوهات الواقعية “المنتشرة” لا تكسر النظام.

---

## A5.1 Seller Non-response
- [ ] no-response on submitted within SLA
- [ ] no-response on payment confirmation within SLA
- [ ] escalation path exists

## A5.2 Buyer Cancellation Scenarios
- [ ] cancel before review
- [ ] cancel after approval (policy)
- [ ] abuse prevention

## A5.3 Price Disputes
- [ ] mismatch between displayed and snapshot handled
- [ ] negotiation override traceable

## A5.4 Payment Disputes
- [ ] proof invalid
- [ ] seller rejects with reason
- [ ] retry and expiry policies

## A5.5 Partial Fulfillment
- [ ] partial approval → child order rules exist
- [ ] partial shipment policy (future) doesn't break model

## A5.6 Abuse & Gaming Scenarios
- [ ] report abuse (trust)
- [ ] spam negotiation
- [ ] fake orders (future flags)

---

## Findings Template
- **Scenario:**  
- **Observed behavior:**  
- **Expected behavior:**  
- **Fix:**
