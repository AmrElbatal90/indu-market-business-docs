# Production Checklist — InduMarket

Every sprint must satisfy this checklist before marking DONE.
Items marked [CORE] are mandatory from Sprint 0. Items marked [FROM Sprint N] become mandatory starting at that sprint.

---

## 1. Business Logic

- [ ] Business rules match approved specifications (A1-A5)
- [ ] State transitions follow the approved state machine (A1.3, A1.13)
- [ ] Pricing calculations match pricing engine rules (A3)
- [ ] All configurable values use settings (S1-S56), not hardcoded magic numbers
- [ ] Edge cases from A5 are handled for the implemented scope
- [ ] Cancellation reason codes are correct (A1.7) [FROM Sprint 6]
- [ ] Responsibility attribution is correct (A1.11) [FROM Sprint 6]

---

## 2. Security & RBAC

- [ ] Authentication required on all non-public endpoints [CORE]
- [ ] JWT tokens validated correctly (B5.1) [CORE]
- [ ] RBAC enforced server-side — not just UI hiding (B5.2) [CORE]
- [ ] Tenant isolation: every query scoped by `organization_id` (B5.3) [CORE]
- [ ] Sub-user permissions cannot exceed owner permissions (B5.P P5) [CORE]
- [ ] Input sanitization against XSS/injection [CORE]
- [ ] Rate limiting on sensitive endpoints (B5.5) [FROM Sprint 8]
- [ ] No data leakage between tenants in API responses [CORE]

---

## 3. Data Integrity & Transactions

- [ ] Critical state transitions wrapped in database transactions (B4.4) [CORE]
- [ ] No partial writes on multi-step operations [CORE]
- [ ] Foreign key constraints enforce referential integrity (B2.4) [CORE]
- [ ] Unique constraints prevent duplicate records (B2.4) [CORE]
- [ ] Pricing snapshot saved on order line at submission time (B2.5) [FROM Sprint 3]
- [ ] Offer versions preserved, not overwritten (B2.5) [FROM Sprint 2]

---

## 4. Audit & Traceability

- [ ] Every state transition generates an event record (B3.1) [CORE]
- [ ] `actor_type` and `actor_id` saved on every mutation (B3.4) [CORE]
- [ ] Payload includes old/new values (B3.1) [CORE]
- [ ] Admin overrides are documented in audit trail (B3.4) [CORE]
- [ ] Pricing decision trace saved: `price_source`, `matched_range_id` (B3.2) [FROM Sprint 3]

---

## 5. Logging & Monitoring

- [ ] Structured logging with correlation ID (D1.1) [CORE]
- [ ] Errors logged with sufficient context for debugging [CORE]
- [ ] No sensitive data in logs (passwords, tokens, PII) [CORE]
- [ ] Business metric events emitted for monitoring (D1.1) [FROM Sprint 8]
- [ ] Health check endpoint exists [CORE]

---

## 6. Concurrency & Race Conditions

- [ ] Optimistic locking or row-level locking on concurrent updates [FROM Sprint 2]
- [ ] Inventory reservation prevents oversell under concurrent orders (A1.9) [FROM Sprint 5]
- [ ] Double-submit prevention on order creation (B4.2) [FROM Sprint 2]
- [ ] Payment confirmation is idempotent (B4.2) [FROM Sprint 4]

---

## 7. Failure Handling & Idempotency

- [ ] Idempotency keys on critical operations: order submit, payment confirm (B4.2) [FROM Sprint 2]
- [ ] Consistent error response format (B4.3) [CORE]
- [ ] Business errors separated from system errors (B4.3) [CORE]
- [ ] Graceful timeout handling — no zombie states [FROM Sprint 2]
- [ ] Failed operations leave system in consistent state [CORE]

---

## 8. Validation

- [ ] All inputs validated server-side (B4.1) [CORE]
- [ ] MOQ enforced at submission time (A1.2) [FROM Sprint 3]
- [ ] `min_order_amount` enforced (A1.2) [FROM Sprint 3]
- [ ] Quantity must be positive integer [FROM Sprint 2]
- [ ] Required fields enforced (not just frontend) [CORE]

---

## 9. Tests

- [ ] Unit tests for business logic (pricing calc, state transitions) (B4.5) [CORE]
- [ ] Integration tests for API flows (B4.5) [CORE]
- [ ] State machine transition tests (B4.5) [FROM Sprint 2]
- [ ] No test depends on external services [CORE]
- [ ] Tests run in CI (or locally reproducible) [CORE]

---

## 10. Documentation

- [ ] Relevant .md specs updated if business rules changed
- [ ] Relevant .html pages updated to match .md
- [ ] Sidebar navigation updated if new pages added
- [ ] SESSION_STATE.md updated
- [ ] SPRINT_ROADMAP.md sprint status updated
