# Sprint Roadmap — InduMarket B2B2C

**Total Sprints:** 10 (Sprint 0–9) = 20 weeks core platform
**Cadence:** 2-week sprints
**Strategy:** Core-first, vertical slices, production-grade per sprint

---

## Roadmap Overview

| Sprint | Name | Goal | Status |
|--------|------|------|--------|
| 0 | Foundation Baseline | Auth, RBAC, DB skeleton, audit logging | PLANNED |
| 1 | Product Catalog & Approval | Factory publishes, admin approves, merchant browses | PLANNED |
| 2 | Order Submission & State Machine | Buyer submits order, factory approves/rejects | PLANNED |
| 3 | Pricing Engine v1 | Price lists, ranges, MOQ, price locking | PLANNED |
| 4 | Payment Flow — Phase X | Bank transfer proof, factory verification | PLANNED |
| 5 | Inventory & Availability | Stock reservation, release, concurrency protection | PLANNED |
| 6 | Cancellations & Responsibility | Cancel rules, reason codes, blame attribution | PLANNED |
| 7 | Pricing v2 & Negotiation | Relationships, negotiation overrides, bulk discounts | PLANNED |
| 8 | Notifications & Escalation | Alerts, timeouts, admin operational tools | PLANNED |
| 9 | Hardening & Production Readiness | Rate limiting, monitoring, DR, feature flags | PLANNED |
| — | *Backlog: Trust Engine* | *Trust scores, ratings, complaints, violations* | *DEFERRED* |

---

## Sprint 0 — Foundation Baseline

**Goal:** Establish project infrastructure — auth, permissions, database foundation, and audit logging skeleton — so every future sprint builds on a secure, traceable base.

**Duration:** Weeks 1–2

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | User authentication (JWT issue/validate/refresh) | B5.1 | MUST |
| 2 | Token expiry & rotation policy | B5.1 | MUST |
| 3 | RBAC framework: roles (Super Admin, Admin by domain, Owner, Sub-user, Customer) | B5.2, B5.P | MUST |
| 4 | Tenant isolation middleware (every query scoped by `organization_id`) | B5.3, B5.P P4 | MUST |
| 5 | Base DB schema: `users`, `organizations`, `roles`, `user_roles`, `permissions` | B2 | MUST |
| 6 | Audit event table + logging skeleton (`actor_type`, `actor_id`, `action`, `payload`) | B3.1, B3.4 | MUST |
| 7 | Consistent API error response format | B4.3 | MUST |
| 8 | Health check endpoint | D1.1 | SHOULD |
| 9 | Project structure, CI skeleton, linting | — | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Product catalog | No products without auth foundation | Sprint 1 |
| Order flow | Depends on products + auth | Sprint 2 |
| Sub-user permission management UI | Permissions framework first | Sprint 1 |
| Rate limiting | Hardening phase | Sprint 9 |

### Dependencies
None — this is the foundation sprint.

### Deliverables

**API Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | Authenticate, return JWT |
| POST | `/auth/refresh` | Refresh token |
| POST | `/auth/logout` | Invalidate token |
| GET | `/auth/me` | Current user + permissions |
| GET | `/health` | Health check |

**Database Tables:**
| Table | Description |
|-------|-------------|
| `users` | All user accounts (buyers, sellers, admins) |
| `organizations` | Companies/factories/merchants |
| `roles` | Role definitions |
| `user_roles` | User-to-role assignments (scoped by org) |
| `permissions` | Screen + action level permissions |
| `audit_events` | Immutable event log |

**Documentation:**
| File | Change |
|------|--------|
| Agile/SPRINT_ROADMAP.md | Sprint 0 status → DONE |
| Agile/SESSION_STATE.md | Updated |

### Acceptance Criteria
- [ ] User can register and login, receives valid JWT
- [ ] JWT is validated on protected endpoints; expired tokens are rejected
- [ ] Super Admin can access all endpoints; domain admin is restricted to their domain
- [ ] Owner can only see their organization's data
- [ ] Sub-user inherits max permissions from owner (cannot exceed)
- [ ] Every API mutation creates an audit event record
- [ ] API errors follow consistent format with business/system separation
- [ ] Health endpoint returns 200 with system status

### Definition of Done
Per PRODUCTION_CHECKLIST.md — all [CORE] items must pass.

---

## Sprint 1 — Product Catalog & Admin Approval

**Goal:** Factory owners can create and publish products. Platform admins review and approve/reject. Merchants can browse approved products.

**Duration:** Weeks 3–4

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Product CRUD for factory owner (create, read, update, soft-delete) | A0 | MUST |
| 2 | Product status lifecycle: DRAFT → PENDING_REVIEW → APPROVED / REJECTED | A0, B5.P P1 | MUST |
| 3 | Admin product review queue (approve, reject, request modifications) | B5.P P1 | MUST |
| 4 | Category & attribute management (admin) | B5.P P1 | MUST |
| 5 | Product listing API (approved products only, tenant-scoped) | B5.3 | MUST |
| 6 | Product detail API | — | MUST |
| 7 | Basic product search (by category, keyword) | — | SHOULD |
| 8 | Sub-user permission management for factory owners | B5.P P2 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Pricing engine | Products exist without pricing first | Sprint 3 |
| Product images/media | Enhancement, not structural | Backlog |
| Trust scores on product display | Non-core | Backlog |
| Search ranking by trust | Non-core | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 0 (Auth/RBAC) | Must be DONE | Blocking |

### Deliverables

**API Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| POST | `/products` | Create product (factory owner) |
| GET | `/products` | List products (filtered by role) |
| GET | `/products/:id` | Product detail |
| PUT | `/products/:id` | Update product |
| DELETE | `/products/:id` | Soft-delete product |
| POST | `/admin/products/:id/approve` | Admin approve |
| POST | `/admin/products/:id/reject` | Admin reject |
| GET | `/admin/products/queue` | Admin review queue |
| CRUD | `/admin/categories` | Category management |

**Database Tables:**
| Table | Description |
|-------|-------------|
| `products` | Product catalog with status lifecycle |
| `categories` | Product categories (hierarchical) |
| `category_attributes` | Attributes per category |
| `product_attributes` | Product attribute values |

### Acceptance Criteria
- [ ] Factory owner creates product → status is DRAFT
- [ ] Owner submits for review → status moves to PENDING_REVIEW
- [ ] Admin approves → APPROVED, product appears in merchant listing
- [ ] Admin rejects → REJECTED with reason, owner notified
- [ ] Merchant sees only APPROVED products from all factories
- [ ] Factory owner sees only their own products (tenant isolation)
- [ ] Sub-user with only R permission cannot create products
- [ ] All actions produce audit events

---

## Sprint 2 — Order Submission & State Machine

**Goal:** Merchant can submit an order (multiple lines) to a factory. Factory can approve, reject, or counter-offer. Order follows the approved state machine.

**Duration:** Weeks 5–6

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Order creation: header + line items | A1.1, A1.2, B2.1 | MUST |
| 2 | Order state machine: DRAFT → SUBMITTED → PENDING_APPROVAL | A1.3, A1.13, B1.1 | MUST |
| 3 | Factory approval: APPROVED state | A1.5 | MUST |
| 4 | Factory rejection: REJECTED state (with reason code) | A1.5 | MUST |
| 5 | Line-level negotiation: counter-offer, accept, reject per line | A1.5, A1.6 | MUST |
| 6 | Partial approval → child order creation | A1.6 | MUST |
| 7 | Offer versioning (history of counter-offers) | B2.1, B2.5 | MUST |
| 8 | Order events log (every transition) | B3.1 | MUST |
| 9 | Idempotency key on order submission | B4.2 | MUST |
| 10 | Optimistic locking on order updates | B4.4 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Pricing engine integration | Use simple listed prices for now | Sprint 3 |
| Payment flow | State machine supports it, but payment not built yet | Sprint 4 |
| Inventory reservation | Deferred to Sprint 5 |
| Cancellation rules | Deferred to Sprint 6 |
| Shipping/fulfillment | Deferred to later sprint |
| Timeouts/expirations | Deferred to Sprint 6 |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 0 (Auth/RBAC) | Must be DONE | Blocking |
| Sprint 1 (Products) | Must be DONE | Blocking |

### Deliverables

**API Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| POST | `/orders` | Create order (buyer) |
| GET | `/orders` | List orders (role-scoped) |
| GET | `/orders/:id` | Order detail + lines + history |
| POST | `/orders/:id/submit` | Submit order to factory |
| POST | `/orders/:id/approve` | Factory approves |
| POST | `/orders/:id/reject` | Factory rejects |
| POST | `/orders/:id/lines/:lineId/counter-offer` | Counter-offer on line |
| POST | `/orders/:id/lines/:lineId/accept` | Buyer accepts counter |
| POST | `/orders/:id/lines/:lineId/reject` | Buyer rejects counter |
| GET | `/orders/:id/events` | Order event history |

**Database Tables:**
| Table | Description |
|-------|-------------|
| `orders` | Order header (status, buyer, seller, org) |
| `order_lines` | Line items (product, qty, price) |
| `order_offers` | Offer versions per line |
| `order_events` | Immutable state transition log |

### Acceptance Criteria
- [ ] Buyer creates order with 3 lines → order in DRAFT
- [ ] Buyer submits → SUBMITTED, factory receives notification
- [ ] Factory approves all lines → APPROVED
- [ ] Factory rejects all lines → REJECTED with reason
- [ ] Factory counter-offers on 2 lines → buyer sees counter-offers
- [ ] Buyer accepts 1, rejects 1 → partial approval creates child order
- [ ] All transitions recorded in order_events with actor attribution
- [ ] Duplicate submit with same idempotency key returns same result
- [ ] Buyer cannot see other buyers' orders (tenant isolation)

---

## Sprint 3 — Pricing Engine v1

**Goal:** Correct price resolution for product display and order submission. Quantity-based price ranges, MOQ enforcement, and price locking.

**Duration:** Weeks 7–8

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Price list management (factory creates/manages) | A3.1 | MUST |
| 2 | Price list → product association | A3.1 | MUST |
| 3 | Quantity-based price ranges (tiers) | A3.2 | MUST |
| 4 | MOQ enforcement at order submission | A1.2, A3.2 | MUST |
| 5 | Price resolution: find correct range for quantity | A3.3 | MUST |
| 6 | Price locking (snapshot) at order submission | A3.5, B2.5 | MUST |
| 7 | "Starts from" + MOQ display on product card | C2.1 | MUST |
| 8 | Price tiers table on product detail page | C2.2 | SHOULD |
| 9 | `price_source` tracking (LISTED) | B3.2 | MUST |
| 10 | `min_order_amount` enforcement | A1.2 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Buyer relationships & relationship pricing | Sprint 7 |
| Negotiated price overrides | Sprint 7 |
| Bulk discounts | Sprint 7 |
| Seasonal/promotional pricing | Backlog |
| Contract pricing | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 2 (Orders) | Must be DONE | Blocking |

### Deliverables

**API Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| CRUD | `/price-lists` | Price list management (factory) |
| CRUD | `/price-lists/:id/products` | Product associations |
| CRUD | `/price-lists/:id/products/:pid/ranges` | Price ranges per product |
| GET | `/products/:id/price` | Resolve price for quantity |

**Database Tables:**
| Table | Description |
|-------|-------------|
| `price_lists` | Price list definitions |
| `price_list_products` | Product-to-price-list mapping |
| `price_ranges` | Quantity-based tiers (min_qty, max_qty, unit_price) |

### Acceptance Criteria
- [ ] Factory creates price list with 3 tiers for a product
- [ ] Buyer sees "Starts from X" on product card (lowest tier price)
- [ ] Buyer adds 50 units → price resolves to correct tier
- [ ] Order submission locks price snapshot on `order_line`
- [ ] Order with quantity below MOQ is rejected with clear error
- [ ] `price_source = LISTED` and `matched_range_id` saved on order line
- [ ] Price change after order submission does not affect locked price

---

## Sprint 4 — Payment Flow (Phase X)

**Goal:** End-to-end bank transfer payment. Buyer uploads proof, factory verifies, system enforces timeouts and attempt limits.

**Duration:** Weeks 9–10

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Payment entity (independent from order) | A2.1, B2.1 | MUST |
| 2 | Payment state machine: AWAITING → PROOF_SUBMITTED → VERIFIED / REJECTED | A2.2 | MUST |
| 3 | Buyer uploads transfer proof (file + metadata) | A2.1 | MUST |
| 4 | Factory reviews and approves/rejects payment | A2.3 | MUST |
| 5 | Payment timeout enforcement (`payment_window_hours` S11) | A1.8, A2.2 | MUST |
| 6 | Max payment attempts limit (S13) | A2.2 | MUST |
| 7 | Payment rejection → buyer can retry (within window + attempts) | A2.2 | MUST |
| 8 | SLA messaging for factory verification deadline | A2.3 | SHOULD |
| 9 | Payment confirmation idempotency | B4.2 | MUST |
| 10 | Order state: APPROVED → AWAITING_PAYMENT → PAID | A1.3 | MUST |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Online payment (Phase Y) | Feature-flagged future | Backlog |
| Payment disputes/escalation | Sprint 8 |
| Refunds | Backlog |
| Split payments | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 2 (Order state machine) | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] After order APPROVED, buyer sees payment instructions
- [ ] Buyer uploads transfer proof → payment status PROOF_SUBMITTED
- [ ] Factory approves → VERIFIED, order moves to PAID
- [ ] Factory rejects → REJECTED, buyer can retry (if within limits)
- [ ] After max attempts exceeded → order escalated / cancelled
- [ ] Payment window expires → order auto-expires
- [ ] Duplicate payment confirmation returns same result (idempotent)

---

## Sprint 5 — Inventory & Availability Protection

**Goal:** Stock tracking, reservation at order submission, release on cancel/expire, concurrent order protection.

**Duration:** Weeks 11–12

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Inventory tracking per product per factory | A1.9 | MUST |
| 2 | Stock reservation at order submission | A1.9 | MUST |
| 3 | Stock release on cancellation/expiration | A1.9 | MUST |
| 4 | Available quantity = total - reserved | A1.9 | MUST |
| 5 | MOQ validation against available stock | A1.2 | MUST |
| 6 | Concurrent order protection (row-level locking) | B4.4 | MUST |
| 7 | Inventory update on fulfillment (stock deduction) | A1.10 | SHOULD |
| 8 | Stock level display on product page | C2 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Multi-warehouse support | Enhancement | Backlog |
| Batch/lot tracking | Enhancement | Backlog |
| Reorder alerts | Enhancement | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 2 (Orders) | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] Factory sets stock = 100 for product
- [ ] Buyer orders 30 → reserved = 30, available = 70
- [ ] Second buyer orders 80 → rejected (only 70 available)
- [ ] First order cancelled → reserved released, available = 100
- [ ] Two buyers simultaneously order 60 each → only one succeeds (race condition prevented)
- [ ] Order expiration releases reserved stock automatically

---

## Sprint 6 — Cancellations & Responsibility

**Goal:** Complete cancellation rules per state, reason codes, line-level withdrawal, blame attribution, timeout expiration handling.

**Duration:** Weeks 13–14

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Cancellation rules per order state (who can cancel when) | A1.7 | MUST |
| 2 | Unified reason codes: buyer, seller, system | A1.7 | MUST |
| 3 | Line-level withdrawal by factory | A1.7 | MUST |
| 4 | Approval timeout → auto-expire (APPROVAL_TIMEOUT) | A1.8 | MUST |
| 5 | Payment timeout → auto-expire (PAYMENT_TIMEOUT) | A1.8 | MUST |
| 6 | Buyer decision timeout on partial approval | A1.8 | MUST |
| 7 | Responsibility tracking (blame on buyer vs seller) | A1.11 | MUST |
| 8 | Inventory release on all cancellation/expiration paths | A1.9 | MUST |
| 9 | Quotation reactivation on line withdrawal | A1.7 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Trust impact of cancellations | Non-core | Backlog |
| Seller suspension from cancellations | Non-core | Backlog |
| Dispute resolution | Sprint 8 |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 4 (Payment) | Must be DONE | Blocking |
| Sprint 5 (Inventory) | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] Buyer cancels before approval → CANCELLED with CHANGED_MIND code
- [ ] Factory cancels → CANCELLED with seller reason code, blame on seller
- [ ] Approval timeout fires → EXPIRED with APPROVAL_TIMEOUT
- [ ] Payment timeout fires → EXPIRED with PAYMENT_TIMEOUT
- [ ] Factory withdraws 1 of 3 lines → line removed, totals recalculated
- [ ] All cancellation/expiration paths release inventory
- [ ] Responsibility correctly attributed in order events

---

## Sprint 7 — Pricing v2 & Negotiation

**Goal:** Merchant-specific pricing through buyer relationships, negotiation price overrides, and bulk discounts.

**Duration:** Weeks 15–16

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Buyer relationships (factory assigns tier to buyer) | A3.4 | MUST |
| 2 | Relationship-based pricing (tier → different price list) | A3.4 | MUST |
| 3 | Price resolution priority: Contract > Relationship > Default | A3.3 | MUST |
| 4 | Negotiated price override (counter-offer changes `locked_price`) | A3.6 | MUST |
| 5 | `price_resolution_source` tracking (CONTRACT/RELATIONSHIP/DEFAULT/NEGOTIATED) | A3.5, B3.2 | MUST |
| 6 | Bulk discount rules | A3.8 | SHOULD |
| 7 | `compare_at_price` on order line (show original vs discounted) | A3.8 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Seasonal/promotional pricing | Backlog |
| Contract pricing management UI | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 3 (Pricing v1) | Must be DONE | Blocking |
| Sprint 2 (Negotiation) | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] Factory assigns buyer to "Gold" tier → buyer sees Gold prices
- [ ] Price resolution picks relationship price over default
- [ ] Counter-offer during negotiation → `price_resolution_source = NEGOTIATED`
- [ ] `price_resolution_source` correctly saved on every order line
- [ ] Bulk discount applied when quantity qualifies
- [ ] `compare_at_price` shows original price before discount

---

## Sprint 8 — Notifications & Escalation

**Goal:** System notifications for all state transitions, timeout warnings, escalation flows, and basic admin operational tools.

**Duration:** Weeks 17–18

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Notification system (in-app + email templates) | A2.4 | MUST |
| 2 | Order state transition notifications (buyer + seller) | A2.4 | MUST |
| 3 | Payment reminders before timeout | A2.4 | MUST |
| 4 | Seller no-response escalation flow | A1.11, A2.5 | MUST |
| 5 | Admin escalation queue | A2.5 | MUST |
| 6 | Admin order management tools | D2 | MUST |
| 7 | Admin dashboard: order stats, pending actions | D2 | SHOULD |
| 8 | Payment dispute basic flow (T-30a/b/c) | A2.5 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Trust dashboards | Non-core | Backlog |
| Complaint management | Non-core | Backlog |
| Violation tools | Non-core | Backlog |
| Push notifications | Enhancement | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| Sprint 6 (Cancellations/timeouts) | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] Buyer receives notification when factory approves/rejects order
- [ ] Seller receives notification when buyer submits order
- [ ] Buyer receives payment reminder 24h before timeout
- [ ] Seller no-response after SLA → auto-escalation to admin
- [ ] Admin can view escalated orders and take action
- [ ] All notifications logged for audit

---

## Sprint 9 — Hardening & Production Readiness

**Goal:** Production-grade security hardening, monitoring dashboards, disaster recovery verification, and feature flag infrastructure.

**Duration:** Weeks 19–20

### Scope
| # | Item | Reference | Priority |
|---|------|-----------|----------|
| 1 | Rate limiting on all sensitive endpoints | B5.5 | MUST |
| 2 | Checkout rate limiting (10/10min, 50/day per buyer) | B5.5 | MUST |
| 3 | Monitoring dashboards: error rates, latency, business metrics | D1.1 | MUST |
| 4 | Structured logging review & gap fill | D1.1 | MUST |
| 5 | Backup verification | D5 | MUST |
| 6 | Restore procedure test | D5 | MUST |
| 7 | Feature flag infrastructure (Phase Y disabled) | D3, B1.5 | MUST |
| 8 | Terms & policies page placeholders | D4 | SHOULD |
| 9 | Security audit: OWASP top 10 review | B5 | SHOULD |
| 10 | Load testing on critical paths | B4.5 | SHOULD |

### Out of Scope
| Item | Reason | Planned Sprint |
|------|--------|----------------|
| Trust engine | Deferred to post-core | Backlog |
| Ratings & reviews | Deferred to post-core | Backlog |
| Advanced analytics | Deferred | Backlog |

### Dependencies
| Dependency | Status | Risk |
|------------|--------|------|
| All previous sprints | Must be DONE | Blocking |

### Acceptance Criteria
- [ ] Rate limiting blocks excessive requests with 429 response
- [ ] Monitoring dashboard shows real-time error rates and latency
- [ ] Backup can be restored to clean environment successfully
- [ ] Feature flag for Phase Y is OFF by default, system works without it
- [ ] No critical OWASP vulnerabilities in security review
- [ ] System handles expected load without degradation

---

## Backlog — Post-Core (Sprint 10+)

These items are explicitly deferred until core platform is production-ready:

| Item | Reference | Estimated Sprints |
|------|-----------|-------------------|
| Trust Engine (signals, scoring, daily snapshots) | A4.0, A4.1 | 1-2 |
| Ratings & Reviews (submission, display, admin) | A4.2 | 1 |
| Complaints & Support Routing | A4.3, A4.4 | 1-2 |
| Violations & Progressive Suspension | A4.5, A4.6 | 1-2 |
| New Seller Fairness (Under Evaluation) | A4.7 | 1 |
| Shipping & Fulfillment tracking | A1.10 | 1 |
| Phase Y (Online Payment Gateway) | A2.6 | 2 |
| Advanced Search & Ranking | B1.5 | 1 |
| Admin Analytics Dashboards | D1.2 | 1 |
| Multi-language Support | — | 1 |
