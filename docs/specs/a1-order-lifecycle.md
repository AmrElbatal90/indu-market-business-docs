# A1) Order Lifecycle Correctness — State Machine

## A1.0 Scope & Document Map

- تعريف حالات الطلب (Order)
- تعريف حالات عناصر الطلب (Order Lines)
- دورة حياة الاستفسار/التسعير (Inquiry/Quotation) — تفاوض قبل السلة
- منطق الموافقة التلقائية والموافقة اليدوية
- القبول الجزئي (Single Order approach)
- Timeouts & Expiry
- Terminal states & reasons

### Table of Contents

| # | Section | Topic |
|---|---------|-------|
| A1.1 | Inquiry & Quotation Lifecycle | Negotiation before cart |
| A1.2 | Order Creation & Cart Flow | Cart → checkout → orders |
| A1.3 | Order States & Flow | State machine + flow diagrams |
| A1.4 | Line Item States | Per-line approval tracking |
| A1.5 | Order Approval Logic | Auto/manual approval |
| A1.6 | Partial Approval | Single order approach |
| A1.7 | Cancellation Rules & Reason Codes | Who can cancel when + codes |
| A1.8 | Timeouts & Expiry | All time-based rules (T1–T11) |
| A1.9 | Stock Reservation & Abuse Protection | Reserve/release + non-payer |
| A1.10 | Shipping, Fulfillment & Delivery | Prep → ship → deliver |
| A1.11 | Seller Accountability & Suspension | SLA, escalation, suspension |
| A1.12 | Terminal States | End states + no-reopen policy |
| A1.13 | State Transition Matrix | Authoritative 44-row reference |
| A1.14 | Settings Summary | All product/seller/admin settings |
| A1.G | Known Gaps | Tracker (G1–G62, GAP 70–76) |
| A1.SC | Scenarios Reference | Real-world scenarios |

### Document Layers

| Layer | Sections | Purpose |
|-------|----------|---------|
| **Pre-Order** | A1.1 | Negotiation & quotation lifecycle |
| **Cart → Order** | A1.2 – A1.4 | Order creation, states, line items |
| **Approval** | A1.5 – A1.6 | Approval logic & partial approval |
| **Rules & Guardrails** | A1.7 – A1.11 | Cancellation, timeouts, stock, shipping, seller SLA |
| **Terminal & Reference** | A1.12 – A1.14 | Terminal states, transition matrix, settings |
| **Appendix** | A1.G, A1.SC | Gaps tracker, scenarios |

### Related Documents

| Document | What it covers | Key cross-references |
|----------|---------------|---------------------|
| **A2 — Payment Model** (payment-model.md) | Payment method selection (Phase X/Y), payment policies, bank account management, proof upload rules, seller verification SLA, escalation actions, notifications | A1.3 (payment states), A1.8 (payment timeouts), A1.9 (stock lock + non-payer), A1.11 (seller SLA), A1.13 (T-23 to T-34 transitions) |
| **A3 — Pricing Engine** (pricing/pricing-engine.md) | Price lists, priority resolution algorithm (CONTRACT → PROMOTIONAL → RELATIONSHIP → DEFAULT), bulk discounts, price snapshot at checkout, card price display, negotiation bypass | A1.2 (pre-checkout price recalc), A1.4 (price_source, price_resolution_source, locked_price, bulk discount fields), A1.7 (PRICING_ERROR), A1.14 (S21–S26 settings) |
| **A4 — Trust Engine** (trust/trust-engine.md) | Trust signals, ratings, complaints, violations, progressive suspension | A1.4 (`previous_line_state` for ST-1/ST-2), A1.5 (auto-approval trust penalty), A1.7 (cancellation flags, `BUYER_SUSPENDED` code), A1.9 (non-payer S15-S17), A1.11 (seller SLA + S6 escalation, seller/buyer suspension), A1.13 (transition matrix) |

---


---

> ### Part I — Pre-Order

---

## A1.1 Inquiry & Quotation Lifecycle ✅ DECIDED

### Overview
Negotiation happens **BEFORE the cart**, as a **separate flow** from the order lifecycle.
Products with `negotiation_enabled = true` show a **"Negotiate Price"** button on the product page (visible only when buyer's quantity >= `negotiation_min_quantity`). During cooldown, button is **disabled** with tooltip: "Negotiation available again in X days". After cooldown expires, button re-enables automatically.

### Why Separate from Order?
| Problem with negotiation inside order | Solution |
|--------------------------------------|---------|
| Buyer must create order just to negotiate (headache) | No order needed — just a conversation |
| Buyer can "play around" without commitment | Inquiry shows real intent |
| Order lifecycle becomes complex (16+ states) | Order is simple; negotiation has its own lifecycle |
| Price not known at checkout | Cart always has final prices |

### Negotiation Flow
```
1. Buyer sees product with negotiation enabled
   (button visible if quantity >= negotiation_min_quantity)
       ↓
2. Buyer sends INQUIRY
   (desired quantity + optional proposed price)
       ↓
3. Seller responds with QUOTATION
   (their price for that quantity)
       ↓
4. Buyer and seller exchange offers (back and forth)
   (up to max_negotiation_rounds OR negotiation_turn_timeout_hours per turn OR negotiation_timeout_hours total — whichever first)
       ↓
   ┌─ AGREED → Quotation ACTIVE for quotation_valid_days
   │           → Buyer adds to cart at negotiated price
   │           → Quantity locked to negotiated amount
   │
   ├─ EXPIRED → Rounds exhausted or timeout
   │           → Buyer can start new negotiation (after cooldown)
   │
   └─ CANCELLED → One party explicitly exits early
                → Buyer can start new negotiation (after cooldown)
```

### Negotiation States
| State | Meaning |
|-------|---------|
| OPEN | Negotiation in progress — offers going back and forth |
| AGREED | Both parties agreed on price and quantity |
| EXPIRED | Rounds exhausted, timeout reached, or no response from waiting party |
| CANCELLED | One party explicitly exits early (buyer or seller, during OPEN only) |

- ~~REJECTED~~ — removed. Redundant with CANCELLED. Negotiation is just back-and-forth offers; there's no "reject" action — you either counter, agree, or walk away.

### Quotation States (after AGREED)
| State | Meaning |
|-------|---------|
| ACTIVE | Agreed price valid, buyer can add to cart |
| EXPIRED | `quotation_valid_days` passed, must re-negotiate |
| USED | Buyer added to cart and checked out — linked to order line |

### Quotation Reuse After Order Failure ✅ DECIDED
When an order containing a negotiated line reaches a terminal failure state, the quotation **reverts to ACTIVE** with a fresh validity timer:

| Order Outcome | Quotation Action |
|---------------|-----------------|
| COMPLETED | Stays USED (done) |
| REJECTED by seller | Reverts to **ACTIVE** — fresh `quotation_valid_days` timer |
| CANCELLED (by buyer, seller, or system) | Reverts to **ACTIVE** — fresh `quotation_valid_days` timer |
| EXPIRED (payment timeout) | Reverts to **ACTIVE** — fresh `quotation_valid_days` timer |

**Key rules:**
- Quotation reverts to ACTIVE = buyer can add it to cart and checkout again
- Validity timer **resets fully** (fresh `quotation_valid_days` from the moment of revert)
- Order line keeps `quotation_id` as historical reference (audit trail: "this order used quotation #123")
- Quotation itself is free — no longer tied to the failed order
- If buyer wants, they can re-checkout immediately with the same quotation

### Quotation Revert on Line-Level Rejection (Partial Approval) ✅ DECIDED
The above covers **order-level** failure. But when the **order succeeds partially** and only a negotiated **line** is rejected:

- Seller rejects a line that has `quotation_id` → quotation reverts to **ACTIVE** immediately (fresh `quotation_valid_days` timer)
- Order continues with remaining approved lines — quotation is freed from this order
- Buyer notified: "Your quotation for [product] at [price] is still valid for X days"
- Order line keeps `quotation_id` as audit reference (line was rejected, but the link shows what was attempted)

**Why immediately?** The buyer never received the product. The seller already agreed to the price. Waiting for order completion would unnecessarily delay the buyer from re-ordering.

### Turn Tracking (`waiting_for`)
Each OPEN negotiation tracks whose turn it is to respond:

| Field | Value | Set when |
|-------|-------|----------|
| `waiting_for` | `SELLER` | Buyer sends inquiry or counter-offer |
| `waiting_for` | `BUYER` | Seller sends quotation or counter-offer |

**Per-turn timeout:**
- Each response **resets** the turn timer and **flips** `waiting_for`
- `negotiation_turn_timeout_hours` = how long each party has per turn (seller sets, e.g., 24h)
- Reminder sent to waiting party at **75%** of turn timeout
- Turn timeout hit → EXPIRED, `expired_reason` = `SELLER_NO_RESPONSE` or `BUYER_NO_RESPONSE`

**Two timers (whichever hits first kills the negotiation):**
| Timer | Purpose | Scope |
|-------|---------|-------|
| `negotiation_turn_timeout_hours` | Per-turn — each party's response window | Resets each turn |
| `negotiation_timeout_hours` | Total ceiling — entire negotiation max time | Never resets |

**Example — 3-turn negotiation (turn timeout = 24h, total timeout = 72h):**
```
Turn 1: Buyer sends inquiry         → waiting_for = SELLER, turn timer = 24h
         Reminder at 18h to seller
         Seller responds at hour 20  → waiting_for = BUYER, turn timer resets = 24h

Turn 2: Reminder at 18h to buyer
         Buyer responds at hour 10   → waiting_for = SELLER, turn timer resets = 24h

Turn 3: Reminder at 18h to seller
         Seller doesn't respond      → hour 24 → EXPIRED (SELLER_NO_RESPONSE)
```

**What it enables:**
- Targeted reminders to the right person each turn
- Fair blame — only the non-responsive party is penalized
- Seller response tracking for negotiations (feeds into trust score)
- Dashboard: "3 negotiations waiting for your response"

### Negotiation History
- Every offer stored as a **round** in `negotiation_offers` table
- Each round includes: `round_number`, `proposed_by`, `proposed_price`, `proposed_quantity`, `timestamp`, `status`
- Full negotiation replay available at any time
- Quotation linked to order line via `quotation_id`

### Multiple Negotiations
- Same buyer **can** have multiple active negotiations for same product (or different variants) with same seller
- Each negotiation is independent with its own quotation
- Limit controlled by two levels:
  - **Super Admin** sets the ceiling (e.g., 10)
  - **Seller** sets their limit from 1 to that ceiling (e.g., 3)
- Scope: per product **variant**, not just per product

### Quotation in Cart Rules
- Cart item linked to `quotation_id`
- **Quantity locked** to negotiated amount — change quantity = re-negotiate
- If quotation expires while in cart → cart item shows **"Price expired, re-negotiate or remove"**
- Buyer can checkout ready items only; items with pending/expired negotiations stay in cart (with warning)
- When remaining negotiations finish later → buyer checks out → **new order**

### Negotiation Cooldown After Failure
- After failed negotiation (EXPIRED or CANCELLED) → buyer **cannot** re-negotiate same product **variant** with same seller for `negotiation_cooldown_days`
- Cooldown controlled by two levels:
  - **Super Admin** sets minimum cooldown (e.g., 1 day)
  - **Seller** sets their cooldown from that minimum up (e.g., 3 days)
- After cooldown → buyer can start new negotiation
- Purpose: forces serious negotiation, prevents spam, positive for seller

### Seller Suspension — Impact on Negotiations & Quotations ✅ DECIDED

When platform admin suspends a seller, their active negotiations and quotations are affected:

| Entity | State | Action |
|--------|-------|--------|
| Negotiation | OPEN | Auto-CANCELLED (`SELLER_SUSPENDED`). Buyer notified. **No cooldown** for buyer |
| Quotation | ACTIVE | Auto-EXPIRED. Buyer notified: "Quotation no longer valid — seller is inactive" |
| Quotation | In cart | Cart item marked **"unavailable — seller suspended"**. Blocked from checkout |

**Key rules:**
- Buyer gets **no cooldown penalty** for suspension-caused cancellations — not their fault
- Buyer gets **no trust signal** — suspension is a platform action, not buyer behavior
- If seller is later reinstated, buyer can start fresh negotiations immediately (no cooldown)

### Product Deactivation — Impact on Negotiations & Quotations ✅ DECIDED

When a seller deactivates (or deletes) a product that has active negotiations or quotations:

| Entity | State | Action |
|--------|-------|--------|
| Negotiation | OPEN | Auto-CANCELLED (`PRODUCT_DEACTIVATED`). Buyer notified. **No cooldown** for buyer |
| Quotation | ACTIVE | Auto-EXPIRED. Buyer notified: "Product no longer available — quotation cancelled" |
| Quotation | In cart | Cart item marked **"unavailable — product deactivated"**. Blocked from checkout |

**Key rules:**
- Buyer gets **no cooldown penalty** — not their fault
- Buyer gets **no trust signal** — deactivation is seller's action
- If seller reactivates product later, buyer can negotiate fresh immediately (no cooldown)
- Same logic applies to: product deleted, product out of stock (different notification message, same behavior)

**Negotiation cancellation reason code:** `PRODUCT_DEACTIVATED`

### Seller Disables Negotiation — Impact on Active Negotiations & Quotations ✅ DECIDED

When seller toggles `negotiation_enabled` from `true` to `false` on a product:

| Entity | State | Action |
|--------|-------|--------|
| Negotiation | OPEN | Auto-CANCELLED (`NEGOTIATION_DISABLED`). Buyer notified. **No cooldown** for buyer |
| Quotation | ACTIVE | **Stays ACTIVE** until `quotation_valid_days` expires naturally. Seller already agreed to that price — disabling future negotiations doesn't revoke existing agreements |
| Quotation | In cart | **Stays valid**. Buyer can still checkout at agreed price until quotation expires |

**Key rules:**
- Buyer gets **no cooldown penalty** — not their fault
- Buyer gets **no trust signal** — seller's choice to disable
- Only **future** negotiations are blocked. Existing agreements honored
- If seller re-enables `negotiation_enabled` later, buyer can negotiate fresh immediately (no cooldown from this event)

**Negotiation cancellation reason code:** `NEGOTIATION_DISABLED`

### Design Principle:
- Multi-round **designed from day one** in the codebase
- **Launch:** single round only (buyer sends inquiry, seller responds, buyer accepts/rejects)
- Later: enable multi-round without rebuild

### Who can negotiate:
- **No role restriction** — anyone who can see the product can negotiate
- Only condition: must request at least `negotiation_min_quantity`
- Applies to: Merchant, Customer, Factory — any buyer

---


---

> ### Part II — Cart & Order

---

## A1.2 Order Creation & Cart Flow ✅ DECIDED

### Who creates the order?
The **buyer** (merchant, factory, or customer) creates the order by submitting the cart.

### Cart → Order Flow
1. Buyer adds products from **multiple sellers** to cart
2. Buyer submits the whole cart (checkout)
3. System **splits** cart into separate orders — one per seller
4. Each order gets its own **Order ID**
5. Buyer sees all orders grouped under one **checkout_batch_id** (visual grouping only)

### Two Entry Points to Cart
| Path | Flow |
|------|------|
| Direct purchase | Buyer adds product at **listed price** → Cart |
| After negotiation | Buyer negotiates → agrees on price → adds product at **negotiated price** → Cart |

Both paths result in the same cart — all items have **known final prices** at checkout.

### What each party sees:
| Who | What they see |
|-----|--------------|
| Buyer | "Checkout #5000" containing: Order #1001 (Factory A, 1 product) + Order #1002 (Factory B, 2 products) |
| Factory A | Only Order #1001 — their 1 product. Knows nothing about Factory B |
| Factory B | Only Order #1002 — their 2 products. Knows nothing about Factory A |

### Negotiate from Cart
- Product with `negotiation_enabled = true` already in cart at listed price → cart shows **"Negotiate"** button
- Buyer clicks negotiate → **same inquiry/quotation flow** as product page (see A1.1)
- **If AGREED** → system transforms the existing cart item (doesn't add again — already in cart):
  - `price` → negotiated price
  - `quantity` → negotiated quantity (**locked**, edit disabled)
  - `price_source` → `NEGOTIATED`
  - `quotation_id` → linked to the agreed quotation
  - Quantity edit button → **disabled/hidden** (same rules as any negotiated item)
- **If EXPIRED/CANCELLED** → negotiate button **disabled** (cooldown starts), price stays at listed price
- **Cooldown after failure**: buyer cannot re-negotiate same product variant with same seller for `negotiation_cooldown_days` (e.g., 3 days). Forces serious negotiation, protects seller from spam.
- **During cooldown**: "Negotiate" button **disabled** (greyed out) with tooltip: "Negotiation available again in X days". Shown on both product page and cart
- **After cooldown expires**: button **re-enabled automatically**. Buyer can try again (from product page or cart)
- Cooldown scope: per product **variant** per buyer per seller (consistent with negotiation limit scope)

### Cart Behavior
- **Edit quantity**:
  - **Listed price items**: buyer can freely change quantity. Price recalculated per quantity tiers (as if adding fresh from catalog)
  - **Negotiated items**: quantity is **locked**. Edit quantity button **disabled/hidden**. If buyer wants a different quantity:
    - **Option A** — add more at listed price: creates a **new separate line** (e.g., 500 @ $8 negotiated + 100 @ $10 listed)
    - **Option B** — delete the negotiated item: loses the negotiated price, `negotiation_cooldown_days` kicks in (can't re-negotiate for X days), AND trust signal **BT-3** (A4.1, LOW severity) on buyer for deleting an approved negotiation (seller invested time). If buyer re-negotiates later, starts from `negotiation_min_quantity` again — may end up at same quantity anyway
  - Example: Buyer negotiates 400 → no, 450 → no, 500 → AGREED. Quantity locked at 500. Wants 600 total? Option A: add 100 at listed price. Option B: delete negotiated line (loses price + cooldown + trust signal)
- **Adding duplicate product**: no-duplicate rule works **per price_source**:
  - **Listed + Listed (same product)**: system shows message "This product is already in your cart" and **replaces** the quantity with the new amount (removes old, puts new), then **recalculates** the price. One line only
  - **Negotiated + Listed (same product)**: creates a **new separate line** (different price_source). Negotiated line is untouched (quantity locked). Example: Line 1 = 500 units @ $8 (negotiated) + Line 2 = 100 units @ $10 (listed) — they don't merge
  - **Negotiated + Listed already exist, buyer adds more listed**: **replaces the listed line** quantity only. Negotiated line untouched. Example: 500 negotiated + 100 listed → buyer adds 200 listed → becomes 500 negotiated + 200 listed
- **Stock validation**: buyer cannot add more than available stock. If stock decreases after adding → validated before checkout (same check as price)
- **Out-of-stock notification**: if stock check fails at checkout, **system automatically** notifies the seller (e.g., "Buyer wants 500 units, only 300 available"). When seller adds more stock, **system automatically** notifies the buyer that item is available again
- **Product unavailable/deactivated**: stays in cart marked as **"unavailable"**. Validated at same time as price and quantity
- **Product variants**: each variant (size, color, etc.) = **separate cart line item** with its own price/quantity/negotiation
- **Price recalculation**: prices are **live** until checkout. Cart open → recalculate. Price changes while browsing → recalculate before checkout. **Once submitted (checkout) → price locked**
- **Cart expiry**: none. Cart lives until buyer clears it
- **Minimum order**: `min_order_quantity` per product (MOQ). `min_order_amount` per seller (optional). Blocked at checkout if not met
- **After checkout**: checked-out items are **removed from cart** (they became orders). Items not selected or still in negotiation **stay in cart**

### Partial Checkout
- Buyer **selects** which ready items to checkout (checkboxes) — not forced to checkout all
- Items with pending or expired negotiations **stay in cart**
- System shows warning: "Only ready items will be checked out. Product X is still in negotiation and will remain in cart."
- When remaining negotiations finish later → buyer checks out again → **new order** (new `checkout_batch_id`)

### Pre-Checkout Validation (system checks before creating orders)
1. ✅ Prices recalculated (latest listed price via priority resolution A3.3, or valid quotation). Bulk discounts (A3.8) re-evaluated on current quantities
2. ✅ Stock available for requested quantities
3. ✅ Products still active (not deactivated/suspended)
4. ✅ Quotations still valid (not expired)
5. ✅ Minimum order quantity per product met
6. ✅ Minimum order amount per seller met (if set)
7. ✅ Seller account still active (not suspended/deactivated). If suspended → all that seller's items blocked, marked "unavailable — seller suspended"
8. ✅ If any check fails → **entire checkout blocked**. Failed items **highlighted in red** with failure reason (e.g., "Out of stock", "Seller suspended"). Buyer must deselect failed items and re-submit. No auto-exclusion — buyer explicitly controls what goes into each order (B2B = high value, buyer must decide)
9. ✅ System **automatically** notifies seller of demand for failed items. When seller restocks → system **automatically** notifies buyer
10. ✅ If any listed price **changed** since buyer added item to cart (A3.3 recalculation returned a different price), system shows warning: **"Price for Product X changed from $10 to $12 since you added it to cart."** Buyer must acknowledge before proceeding. Negotiated prices are exempt (locked by quotation)
11. ✅ Seller account must not be in SOFT_BLOCK status (A4.6 Level 2). If seller is SOFT_BLOCK → all that seller's items blocked: "Seller temporarily not accepting new orders"
12. ✅ If buyer requires admin pre-approval (set by Trust Engine Policy Layer, A4.1 S28 threshold), checkout is held pending admin approval before orders enter DRAFT

### Stock Shortage on Negotiated Items (at checkout) ✅ DECIDED
When pre-checkout validation detects available stock < negotiated quantity:

- System shows buyer: **"Only 400 of 500 available. Your negotiated price of $8/unit still applies. Checkout with 400?"**
- **If buyer accepts** → quantity adjusts to 400, negotiated price stays $8, system **re-runs all pre-checkout validations** on adjusted totals (including `min_order_amount`), then checkout proceeds
- **If buyer declines** → item stays in cart, buyer can wait for restock or delete

**Key rules:**
- Negotiated **price stays locked** — only quantity adjusts **down**
- Buyer must **explicitly accept** the reduced quantity (no auto-adjustment)
- Does NOT allow increasing quantity — only decreasing to match available stock
- **No cooldown, no trust signal** — stock shortage is not buyer's fault
- Quotation record updated: `adjusted_quantity`, `adjustment_reason = STOCK_SHORTAGE`
- If stock later increases back to 500, buyer can delete and re-add from quotation at full quantity
- After quantity adjustment, system **re-runs all pre-checkout validations** (min_order_amount, min_order_quantity, seller status, etc.) on the adjusted totals. If any check fails → buyer informed before proceeding ([scenario →](#sc-g49))

### Key Rules:
- `checkout_batch_id` is a **UI grouping only**, NOT a business entity
- Each Seller Order is **independent** — its own lifecycle, its own payment
- No "parent order" concept — each seller order IS the real order
- Seller never sees other sellers' orders from the same checkout
- Cart always has final known prices (listed or negotiated)

---

## A1.3 Order States & Flow ✅ DECIDED

### Important: Negotiation is NOT part of the order lifecycle
Negotiation happens **BEFORE the cart** via the Inquiry/Quotation flow (see A1.1).
By the time an order is created, all prices are final (either listed price or negotiated price from accepted quotation).

### States (Canonical)
| State | Meaning | Decision Owner |
|-------|---------|---------------|
| DRAFT | Order created from cart split, system evaluating lines | System |
| SUBMITTED | Sent to seller — has lines needing manual approval | System |
| UNDER_REVIEW | Seller opened and is reviewing the order | Seller |
| AWAITING_BUYER_DECISION | Seller did partial approval, waiting for buyer | Buyer |
| APPROVED | All lines resolved, ready for payment | System |
| AWAITING_PAYMENT | Payment window open | Buyer |
| PAYMENT_SUBMITTED | Buyer submitted payment proof | Buyer |
| PAYMENT_CONFIRMED | Seller confirmed payment received. Waiting for seller to start preparing | Seller |
| PAYMENT_REJECTED | Seller rejected payment proof (wrong amount, fake, etc.) | Seller |
| READY | Seller manually marked "Start Preparing". Order actively being prepared | Seller |
| SHIPPED | Order shipped by seller | Seller |
| DELIVERED | Order received. Triggered by: buyer confirms OR auto after `auto_deliver_days` from SHIPPED (with reminders at 50% and 75%) | Buyer/System |
| COMPLETED | Order finished, eligible for rating (A4.2) and complaint (A4.3). Triggered by: buyer confirms receipt OR auto after `auto_complete_days` from DELIVERED (no dispute). Open complaints (A4.3) do NOT block auto-completion — complaints are a post-order feedback channel independent from order lifecycle. Only open disputes (A5) may block auto-completion | Buyer/System |
| REJECTED | Fully rejected by seller | Seller |
| CANCELLED | Cancelled by buyer, seller, or system | Buyer/Seller/System |
| EXPIRED | Timed out (approval or payment) | System |

### Transition: APPROVED → AWAITING_PAYMENT
- APPROVED is a **recorded pass-through state** — it gets logged in `order_state_history` for audit & statistics, but the order does NOT wait there
- System **automatically** moves order to AWAITING_PAYMENT immediately after APPROVED
- Buyer sees the order at AWAITING_PAYMENT with **"Pay Now"** button
- For statistics: query `order_state_history` where `state = APPROVED` → exact count of approvals per month, by whom, when
- Every state transition is logged: `order_id`, `from_state`, `to_state`, `changed_by`, `timestamp`

### Order State Flow
```
Cart Checkout
    ↓
  DRAFT (system evaluates each line)
    ↓
  ┌─ All lines auto-approved? ─→ APPROVED (logged) → auto → AWAITING_PAYMENT
  │
  └─ Any line needs manual review? ─→ SUBMITTED → UNDER_REVIEW
                                          ↓
                                    Seller reviews all lines (see A1.5)
                                          ↓
                              ┌─ All approved ─→ APPROVED (logged) → auto → AWAITING_PAYMENT
                              ├─ Some approved, some rejected ─→ AWAITING_BUYER_DECISION
                              └─ All rejected ─→ REJECTED

  AWAITING_BUYER_DECISION
    ↓
  ┌─ Buyer accepts partial ─→ APPROVED (logged) → auto → AWAITING_PAYMENT
  ├─ Buyer rejects all ─→ CANCELLED
  ├─ No response after buyer_decision_timeout_hours → auto-CANCELLED (BUYER_DECISION_TIMEOUT)
  └─ Seller revokes all approved lines → REJECTED (see Seller Revoke rules)
     (Seller revokes some lines → stays AWAITING_BUYER_DECISION, buyer sees updated partial)

  AWAITING_PAYMENT
    ↓
  ├─ Seller cancels → CANCELLED (seller reason: OUT_OF_STOCK, DAMAGED_GOODS, etc. + trust signal ST-3 (A4.1))
  ├─ Buyer cancels → CANCELLED (buyer reason + trust signal BT-2, A4.1)
  └─ Buyer submits payment → PAYMENT_SUBMITTED
    ↓
  ┌─ Seller confirms → PAYMENT_CONFIRMED → Seller clicks "Start Preparing" → READY → SHIPPED
  │
  └─ Seller rejects → PAYMENT_REJECTED (reason mandatory)
      ├─ Attempts remaining → back to AWAITING_PAYMENT (payment_window_hours resets fully, buyer sees reason, re-uploads)
      └─ Max attempts reached → ESCALATED to platform admin (NOT auto-cancelled)

  Payment window on rejection retry:
    - Timer RESETS fully after each PAYMENT_REJECTED → buyer gets fresh payment_window_hours
    - Example: payment_window_hours = 48h, payment_attempts = 3
      Attempt 1: 48h → rejected at hour 40 → Attempt 2: fresh 48h → rejected at hour 10 → Attempt 3: fresh 48h
    - Max theoretical lock = payment_window_hours × payment_attempts (e.g., 48h × 3 = 6 days)
    - Acceptable: payment_attempts is capped by S7 (max 5), payment_window_hours capped by S13 (max 48h)

  Max payment attempts reached — escalation (NOT auto-cancel):
    - Order stays at PAYMENT_SUBMITTED (frozen)
    - Support ticket auto-created: "Payment dispute — buyer submitted X proofs, all rejected by seller"
    - Why not auto-cancel: money may already be transferred. 3 possible scenarios:
      1. Honest buyer made mistakes (wrong amount, blurry photo) — buyer's fault
      2. Abusive buyer submitted garbage proofs — buyer's fault
      3. Seller employee mistake/deception — buyer DID pay correctly — seller's fault
    - Admin reviews: checks proofs, checks seller's bank, decides
    - Admin actions:
      - Confirm payment → PAYMENT_CONFIRMED (order continues)
      - Cancel order → CANCELLED (PAYMENT_MAX_ATTEMPTS_EXCEEDED) with blame on appropriate party
    - Both parties notified: "Payment is under platform review"
    - Principle: money may have changed hands → humans take over

  PAYMENT_REJECTED reason codes (seller must select one):
    - WRONG_AMOUNT — amount doesn't match order total
    - WRONG_ACCOUNT — transferred to wrong bank account
    - UNREADABLE_PROOF — receipt image is blurry/cropped
    - DUPLICATE_RECEIPT — same receipt used before
    - EXPIRED_RECEIPT — old transaction, not for this order
    - OTHER — free text required

  SHIPPED
    ↓
  ┌─ Buyer confirms "Order Received" → DELIVERED (delivery_reason = BUYER_CONFIRMED)
  └─ No response after auto_deliver_days → reminders at 50% & 75% → auto-DELIVERED (delivery_reason = AUTO_DELIVERED)

  DELIVERED
    ↓
  ┌─ Buyer confirms receipt → COMPLETED (completion_reason = BUYER_CONFIRMED)
  └─ No response after auto_complete_days → auto-COMPLETED (completion_reason = AUTO_COMPLETED)

  Note: Buyer can open dispute during DELIVERED window (before auto-complete)

  Terminal: REJECTED, CANCELLED, EXPIRED, COMPLETED
```

### Order-Level Data Fields (audit trail)
Each order stores the following fields at the order level (distinct from line-level fields in A1.4):

| Field | Type | Purpose |
|-------|------|---------|
| `order_id` | ID | Unique order identifier |
| `checkout_batch_id` | ID | UI grouping — links orders created in the same checkout (NOT a business entity) |
| `buyer_id` | ID | Buyer who placed the order |
| `seller_id` | ID | Seller who fulfills the order |
| `order_state` | enum | Current state (see States table above) |
| `payment_method` | enum | `BANK_TRANSFER` (Phase X). Extensible to online payment in Phase Y |
| `seller_bank_account_snapshot` | JSON | Snapshot of seller's verified bank details at checkout (A2.1). Frozen — not affected by later bank changes |
| `order_total` | decimal | Sum of all approved line totals (A1.6). Updated after partial approval |
| `currency` | enum | Order currency — from S20 `default_currency` (A2) |
| `cancellation_reason_code` | enum or null | Standard code when CANCELLED (16 codes — A1.7) |
| `cancellation_reason_text` | text or null | Free text (required when code = OTHER) |
| `cancelled_by` | enum or null | `BUYER`, `SELLER`, or `SYSTEM` |
| `delivery_reason` | enum or null | `BUYER_CONFIRMED` or `AUTO_DELIVERED` (A1.10) |
| `completion_reason` | enum or null | `BUYER_CONFIRMED` or `AUTO_COMPLETED` (A1.10) |
| `created_at` | timestamp | When order was created (DRAFT) |
| `updated_at` | timestamp | Last state change |

> **Line-level fields** (per item) are defined in A1.4. **Order-level fields** (per order) are defined here. Together they form the complete order audit trail.

### What was removed from previous version:
- ~~NEGOTIATION~~ — moved to separate Inquiry/Quotation lifecycle (A1.1)
- Negotiation no longer exists on the order level
---

## A1.4 Line Item States ✅ DECIDED

Each line item within an order tracks its **approval status**:

| State | Meaning |
|-------|---------|
| AUTO_APPROVED | System auto-approved (no manual review needed) |
| PENDING_REVIEW | Awaiting seller manual review |
| APPROVED | Seller manually approved |
| REJECTED | Rejected by seller (reason required) |

### Price Source Tracking
Each line tracks where the price came from at two levels:

| Field | Value | Meaning |
|-------|-------|---------|
| `price_source` | `LISTED` | Product's listed/published price (resolved via pricing engine A3.3) |
| `price_source` | `NEGOTIATED` | Price from approved quotation (bypasses pricing engine — A3.6) |
| `price_resolution_source` | `CONTRACT` / `PROMOTIONAL` / `RELATIONSHIP` / `DEFAULT` / null | Detailed pricing engine resolution tier (A3.3). Populated only when `price_source = LISTED`. Null when NEGOTIATED |
| `quotation_id` | (ID or null) | Link to quotation record (if negotiated) |

> **`price_source`** = high-level origin (LISTED vs NEGOTIATED). **`price_resolution_source`** = which pricing tier won inside the engine (A3.3 priority ladder). Both are frozen at checkout.

### Auto-Approval Logic (per line, evaluated at checkout)
```
IF product.requires_approval = false
  → AUTO_APPROVED

ELSE IF product was negotiated AND seller.auto_approve_negotiated = true
  → AUTO_APPROVED

ELSE
  → PENDING_REVIEW (seller must manually approve/reject)
```

### Line Rejection Reason Codes (standardized)
| Code | Meaning |
|------|---------|
| `INSUFFICIENT_STOCK` | Not enough stock to fulfill this line |
| `DISCONTINUED` | Product discontinued since order was placed |
| `PRICING_ERROR` | Listed price was incorrect |
| `QUALITY_ISSUE` | Product has quality problems, can't ship |
| `MOQ_NOT_MET` | Quantity below minimum the seller can fulfill |
| `OTHER` | Other — free text required |

### Line-Level Data Fields (audit trail)
Each line item stores the following for full traceability:

| Field | Type | Purpose |
|-------|------|---------|
| `line_state` | enum | AUTO_APPROVED, PENDING_REVIEW, APPROVED, REJECTED |
| `price_source` | enum | LISTED or NEGOTIATED |
| `price_resolution_source` | enum or null | CONTRACT, PROMOTIONAL, RELATIONSHIP, or DEFAULT — detailed tier from pricing engine (A3.3). Null when NEGOTIATED |
| `quotation_id` | ID or null | Link to quotation record (if negotiated) |
| `locked_price` | decimal | Final unit price locked at checkout. For LISTED: priority-resolved price after bulk discount if applicable (A3.3 → A3.8). For NEGOTIATED: quotation price as-is (no bulk discount — BD6) |
| `locked_quantity` | number | Quantity at checkout |
| `line_total` | decimal | locked_price × locked_quantity |
| `compare_at_price` | decimal or null | "Was" price before promotion (from A3.2 `compare_at_price`). Used for "was/now" display on order UI. Null if no promotional pricing |
| `applied_discount_rule_id` | ID or null | Bulk discount rule that was applied (A3.8). Null if no discount |
| `bulk_discount_name` | string or null | Name of the applied discount rule (audit) |
| `bulk_discount_type` | enum or null | `percentage` or `fixed` — type of discount applied |
| `bulk_discount_value` | decimal or null | Discount value (e.g. 5 for 5%, or 2.00 for fixed) |
| `bulk_discount_amount` | decimal or null | Actual discount amount per unit (calculated) |
| `rejection_reason_code` | enum or null | Standard code (if rejected) |
| `rejection_reason_text` | text or null | Free text (if rejected or OTHER) |
| `previous_line_state` | enum or null | State before rejection (AUTO_APPROVED, APPROVED, or PENDING_REVIEW). Used by trust engine: revoking AUTO_APPROVED = worst penalty, rejecting PENDING_REVIEW = normal |
| `reviewed_by` | user_id or SYSTEM | Who approved/rejected |
| `reviewed_at` | timestamp or null | When approval/rejection happened |

### Line States on Order Terminal State
When an order reaches a terminal state (EXPIRED, CANCELLED, REJECTED), line items **keep their current state — frozen in time**:
- Order EXPIRED → line was PENDING_REVIEW → stays PENDING_REVIEW
- Order CANCELLED → line was AUTO_APPROVED → stays AUTO_APPROVED
- No new line states needed. The **order state** tells the full story; line states show how far each line got for audit

### Key Rules:
- Reason tracked for every rejection (standard code + optional free text)
- No line can proceed to fulfillment unless APPROVED or AUTO_APPROVED
- Rejected lines stay in the order (never deleted) for audit trail
- Price is locked at checkout (listed) or at quotation acceptance (negotiated)
- Line states are about **order approval**, NOT negotiation (negotiation is pre-cart)
- On order terminal state, lines freeze — no state change

### What was removed from previous version:
- ~~COUNTERED~~ — moved to Inquiry/Quotation lifecycle
- ~~ACCEPTED_BY_BUYER~~ — moved to Inquiry/Quotation lifecycle
- ~~PENDING~~ — replaced with more specific PENDING_REVIEW
- ~~EXPIRED~~ — line items don't expire; orders expire

---


---

> ### Part III — Approval Logic

---

## A1.5 Order Approval Logic ✅ DECIDED

### Per-Line Evaluation at Checkout
When buyer checks out, system evaluates each line independently:

| Condition | Line Result |
|-----------|------------|
| `product.requires_approval = false` | AUTO_APPROVED |
| Product was negotiated + `seller.auto_approve_negotiated = true` | AUTO_APPROVED |
| `product.requires_approval = true` (not negotiated, or auto_approve off) | PENDING_REVIEW |

### Order-Level Result
| Line Results | Order State |
|-------------|-------------|
| ALL lines AUTO_APPROVED | → APPROVED → AWAITING_PAYMENT (skips seller review) |
| ANY line PENDING_REVIEW | → SUBMITTED (seller reviews all lines) |

### Example — 5 products in one seller's order:
| Line | Negotiated? | requires_approval | auto_approve_negotiated | Result |
|------|------------|-------------------|------------------------|--------|
| Product 1 | Yes, agreed | true | true | AUTO_APPROVED |
| Product 2 | Yes, agreed | true | true | AUTO_APPROVED |
| Product 3 | No | false | — | AUTO_APPROVED |
| Product 4 | No | true | — | **PENDING_REVIEW** |
| Product 5 | No | true | — | **PENDING_REVIEW** |

→ Order has PENDING_REVIEW lines → **SUBMITTED** to seller
→ Seller sees: 3 auto-approved (with badge), 2 need their decision
→ Seller approves Product 4, rejects Product 5
→ Order → **AWAITING_BUYER_DECISION** (partial approval)
→ Buyer accepts partial → Order → **APPROVED** (Products 1-4 fulfilled, Product 5 REJECTED stays for audit)

### Seller Review Screen:
When order is at SUBMITTED/UNDER_REVIEW with mixed lines:
- **ALL lines visible** — both auto-approved and pending
- **Auto-approved lines**: shown with **"Auto-approved"** badge. Seller **can** change status to REJECTED (not locked)
- **Pending lines**: actionable — seller must approve or reject each one
- **Rejecting an auto-approved line = trust penalty on seller** — seller configured auto-approval, buyer trusted it, seller broke that trust. Worse than rejecting a PENDING_REVIEW line. Fires **ST-1** (A4.1, SEVERE)
- **Why allow it?** Better to reject early at UNDER_REVIEW than cancel the whole order later at APPROVED/AWAITING_PAYMENT — less damage to buyer, less wasted time
- If seller rejects auto-approved lines → result may become partial approval → same AWAITING_BUYER_DECISION flow

### Normal Simple Flow (most orders):
```
Cart → Checkout → All auto-approved → AWAITING_PAYMENT → Pay → Done
```
No extra steps. The approval logic only kicks in when needed.

---

## A1.6 Partial Approval — Single Order Approach ✅ DECIDED

### How it works:
When a seller approves some lines and rejects others:

1. Seller reviews order with pending lines
2. Seller approves some, rejects others
3. Order state → `AWAITING_BUYER_DECISION`
4. Buyer sees: "X of Y items approved. Accept partial or reject all?"
5. **If buyer accepts partial:**
   - Approved lines stay APPROVED in the **same order**
   - Rejected lines marked REJECTED (stays in order for audit trail)
   - Payment calculated for APPROVED + AUTO_APPROVED lines only
   - Order continues its lifecycle (payment → shipping → delivery)
6. **If buyer rejects all:**
   - Entire order → CANCELLED
7. **If buyer doesn't respond** within `buyer_decision_timeout_hours` (seller sets, min = S10: 48h):
   - Auto-CANCELLED (`BUYER_DECISION_TIMEOUT`) — treated as implicit "reject all"
   - Stock released, both parties notified
   - See A1.7 cancellation rules and A1.8 for timeout details

### Why NOT child orders:
- ❌ No `parent_order_id` needed
- ❌ No order cloning logic
- ❌ No two-ID confusion
- ✅ One order ID throughout the lifecycle
- ✅ Rejected lines stay visible (full audit trail)
- ✅ Simpler UI — buyer and seller look at one order
- ✅ Simpler queries and reporting
- ✅ Negotiation history preserved via quotation_id link

### Key Rules:
- Rejected lines stay in the order with REJECTED status (never deleted)
- Payment total = sum of APPROVED + AUTO_APPROVED lines only
- Buyer MUST explicitly accept or reject partial approval (no auto-accept)

### Seller `min_order_amount` Check on Partial Approval:
When seller submits partial approval (approves some, rejects others), system checks:
- Calculate approved total = sum of approved lines only
- If approved total < seller's `min_order_amount`:
  - Warning to seller: **"Approved total (8,000) is below your minimum order amount (10,000). Continue with partial approval?"**
  - Seller **confirms** → proceeds to AWAITING_BUYER_DECISION (seller made informed decision)
  - Seller **goes back** → returns to review screen to adjust approvals
- If approved total >= `min_order_amount` → no warning, proceeds normally
- Seller's explicit confirmation overrides their own minimum — the minimum prevents nuisance orders at checkout, but seller actively reviewed and decided

### Buyer Partial Approval Screen:
When order enters AWAITING_BUYER_DECISION, buyer sees:
- **Approved lines**: product, quantity, unit price, line total — normal display
- **Rejected lines**: product, quantity, unit price — greyed out / strikethrough, with seller's rejection reason per line
- **Total comparison**: "Original total: X → Approved total: Y" — shown prominently
- Buyer clicks **Accept partial** or **Reject all**
- No hidden math — buyer decides with full clarity on what they're paying

---


---

> ### Part IV — Rules & Guardrails

---

## A1.7 Cancellation Rules & Reason Codes ✅ DECIDED

### Cancellation Rules (per state)
| Order State | Can Buyer Cancel? | Notes |
|-------------|-------------------|-------|
| DRAFT | ✅ Yes, free | System processing, no impact |
| SUBMITTED | ✅ Yes, free | Seller hasn't started reviewing |
| UNDER_REVIEW | ⚠️ Yes, but notify seller | Seller is already reviewing |
| AWAITING_BUYER_DECISION | ✅ Yes (= "reject all") | Same as rejecting partial approval. Auto-CANCELLED after `buyer_decision_timeout_hours` if no response |
| APPROVED | ⚠️ Yes, but trust signal BT-2 (A4.1) on buyer | Order was agreed, cancelling wastes seller time |
| AWAITING_PAYMENT | ⚠️ Yes, but trust signal BT-2 (A4.1) on buyer | Payment window open, no money exchanged yet. BT-1 is for PAYMENT_TIMEOUT (non-payment expiry), not active cancellation |
| PAYMENT_SUBMITTED | ❌ No | Payment proof under review, wait for result |
| PAYMENT_CONFIRMED | ❌ No | Money received, seller preparing |
| READY | ❌ No | Order being prepared |
| SHIPPED | ❌ No | Already shipped |
| DELIVERED | ❌ No | Open dispute instead |

- Repeated cancellations after APPROVED generate trust signals BT-2 (A4.1, MEDIUM). Tracked by Trust Engine — pattern impacts buyer trust score
- After PAYMENT_CONFIRMED, buyer must open a **dispute** instead of cancelling

### Seller Cancellation Rules (per state)
| Order State | Can Seller Cancel? | Notes |
|-------------|-------------------|-------|
| DRAFT | N/A | System processing, seller not involved yet |
| SUBMITTED | ✅ Yes (= "reject all lines") | → REJECTED. Per-line reason required. UI shortcut: select reason for first line → "Apply to all other lines" button |
| UNDER_REVIEW | ✅ Yes (= "reject all lines") | → REJECTED. Per-line reason required. Same UI shortcut available |
| AWAITING_BUYER_DECISION | ⚠️ Yes — **revoke approved lines** (not cancel order) | Seller can revoke individual approved lines. Reason required + trust penalty. See Seller Revoke rules below |
| APPROVED | ⚠️ Yes, reason required, trust signal ST-3 (A4.1) | → CANCELLED (seller cancellation codes). Buyer notified immediately |
| AWAITING_PAYMENT | ⚠️ Yes, reason required, trust signal ST-3 (A4.1) | → CANCELLED (seller cancellation codes). Same as APPROVED — buyer hasn't paid yet |
| PAYMENT_SUBMITTED | ❌ No | Payment proof under review — must confirm or reject payment, not cancel order |
| PAYMENT_CONFIRMED | ❌ No | Money received — must fulfill. Buyer can open dispute |
| READY | ❌ No | Order being prepared — must fulfill |
| SHIPPED | ❌ No | Already shipped — must fulfill |

- Trust signal ST-3 (A4.1) fires on each seller cancellation after APPROVED. Repeated cancellations escalate via seller accountability (A1.11)
- Seller cancellation reason is **mandatory** (reason_code + free text)
- After PAYMENT_CONFIRMED, only buyer can open a **dispute** — seller must fulfill

### Seller Revoke During AWAITING_BUYER_DECISION ✅ DECIDED

When seller discovers they can't fulfill approved lines while buyer is deciding on partial approval:

**Seller action:**
- Seller clicks **"Revoke Approval"** on individual approved lines (not cancel the whole order)
- **Reason required** per revoked line (same line rejection reason codes: INSUFFICIENT_STOCK, DAMAGED_GOODS, etc.)
- **Trust penalty on seller** — approved then revoked is worse than rejecting at UNDER_REVIEW. Fires **ST-2** (A4.1, HIGH). If the revoked line was AUTO_APPROVED, **ST-1** (A4.1, SEVERE) also fires

**Buyer protection (server-side recheck):**
- Buyer **notified immediately**: "Seller updated order #[ID]. Please review before deciding."
- When buyer opens the order → sees updated view: revoked lines shown with reason, remaining approved lines shown normally
- When buyer clicks **"Accept partial"** → system **rechecks server-side** before committing. If order changed since buyer's last view → shows: "Order was updated by seller. Please review changes before proceeding." Buyer must acknowledge changes first
- Updated total comparison: "Original total: X → Current approved total: Y"

**Two outcomes after revoke:**

| Outcome | Trigger | Action |
|---------|---------|--------|
| Some lines still approved | Seller revoked some but not all | Order stays at AWAITING_BUYER_DECISION. Buyer sees updated partial. `buyer_decision_timeout` keeps ticking. Buyer chooses: accept remaining or reject all |
| All lines revoked | Seller revoked every approved line | Order → **REJECTED** automatically. `buyer_decision_timeout` cancelled. Buyer notified: "Seller revoked all approved items. Order rejected. Reasons: [per-line]" |

**Stock:** Revoked lines' stock **released immediately** (same as rejection).

**Quotation revert:** If revoked line has `quotation_id` → quotation reverts to **ACTIVE** immediately (same as G45 line-level rejection).

**`min_order_amount` check:** If revoke drops approved total below `min_order_amount` → seller warned (same G41 logic: "Remaining total (X) is below your minimum (Y). Continue?"). Seller confirms or cancels the revoke. ([scenario →](#sc-g50))

### Cancellation Reason Codes (standardized)

**Buyer cancellations:**
| Code | Meaning |
|------|---------|
| `CHANGED_MIND` | Buyer changed their mind |
| `FOUND_BETTER_PRICE` | Found a better price elsewhere |
| `ORDERED_BY_MISTAKE` | Ordered by accident |
| `DELIVERY_TOO_SLOW` | Delivery timeline not acceptable |
| `OTHER` | Other — free text required |

**Seller cancellations:**
| Code | Meaning |
|------|---------|
| `OUT_OF_STOCK` | Insufficient stock to fulfill |
| `DAMAGED_GOODS` | Goods damaged, cannot ship |
| `PRICING_ERROR` | Listed price was incorrect |
| `CANNOT_FULFILL` | Cannot fulfill for operational reasons |
| `OTHER` | Other — free text required |

**System expirations (timeout — nobody acted) → EXPIRED:**
| Code | Meaning |
|------|---------|
| `APPROVAL_TIMEOUT` | Seller didn't review within `approval_timeout_hours` |
| `PAYMENT_TIMEOUT` | Buyer didn't pay within `payment_window_hours` |

**System cancellations (active decisions) → CANCELLED:**
| Code | Meaning |
|------|---------|
| `BUYER_DECISION_TIMEOUT` | Buyer didn't respond to partial approval within `buyer_decision_timeout_hours` (implicit "reject all") |
| `PAYMENT_MAX_ATTEMPTS_EXCEEDED` | Max payment proof attempts reached — admin reviewed and decided to cancel |
| `SELLER_NO_RESPONSE` | Seller didn't respond — escalated, admin decided to cancel |
| `SELLER_SUSPENDED` | Seller suspended by platform admin — pre-payment orders auto-cancelled |
| `BUYER_SUSPENDED` | Buyer suspended by platform admin — pre-payment orders auto-cancelled. See A1.11 Buyer Suspension + A4.6 |
| `ADMIN_CANCELLED` | Admin cancelled order during escalation — with blame on appropriate party (buyer or seller). See A2.5 T-30c |


---

## A1.8 Timeouts & Expiry ✅ DECIDED

### Comprehensive Timeout Matrix

All time-based rules in one place. Details in referenced sections.

#### Pre-Cart Timeouts (Negotiation & Quotation)

| # | Setting | Who Sets | Scope | Default | Ceiling | On Breach | Reminder | Ref |
|---|---------|----------|-------|---------|---------|-----------|----------|-----|
| T1 | `max_negotiation_rounds` | Seller | Per negotiation | 5 | — | EXPIRED (`ROUNDS_EXHAUSTED`) | — | A1.1 |
| T2 | `negotiation_turn_timeout_hours` | Seller | Per turn (resets each response) | 24h | — | EXPIRED (`TURN_TIMEOUT` + `SELLER_NO_RESPONSE` or `BUYER_NO_RESPONSE`) | 75% of turn | A1.1 |
| T3 | `negotiation_timeout_hours` | Seller | Total ceiling (never resets) | 48h | — | EXPIRED (`TOTAL_TIMEOUT`) | — | A1.1 |
| T4 | `quotation_valid_days` | Seller | After AGREED | 3 days | — | Quotation EXPIRED → must re-negotiate. In cart → warning: "Price expired" | — | A1.1 |

- T1, T2, T3: whichever hits first kills the negotiation
- `expired_reason` tracks exact cause
- After EXPIRED or CANCELLED → cooldown (`negotiation_cooldown_days`) before re-negotiation

#### Post-Order Timeouts (Order Lifecycle)

| # | Setting | Who Sets | Scope | Default | Ceiling (Super Admin) | On Breach | Reminder | Ref |
|---|---------|----------|-------|---------|----------------------|-----------|----------|-----|
| T5 | `approval_timeout_hours` | Seller | DRAFT → seller must review | 24h | Max = S18: 72h. SLA guard = S11 (48h) | EXPIRED (`APPROVAL_TIMEOUT`). Stock released | 75% of S11 | A1.3 |
| T6 | `buyer_decision_timeout_hours` | Seller | AWAITING_BUYER_DECISION → buyer must decide | 72h | Min = S10: 48h (seller sets from this minimum up) | CANCELLED (`BUYER_DECISION_TIMEOUT`). Stock released | 75% | A1.3, A1.6 |
| T7 | `payment_window_hours` | Seller | AWAITING_PAYMENT → buyer must pay | 48h | S13: `max_payment_window_hours` (48h). Effective value may be halved per buyer if non-payer soft threshold S15 is breached (A1.9). Trust Engine (A4.1) may also adjust this value via Policy Layer | EXPIRED (`PAYMENT_TIMEOUT`). Stock released. Resets fully on each PAYMENT_REJECTED retry | 75% | A1.3 |
| T8 | `seller_response_hours` | Seller | Per step: review, payment verify, start preparing, ship | 24h | S11: `max_seller_response_days` (2 days) | Below own SLA → ranking drops. Above S11 → escalation + strike toward S6 | 75% of S11 | A1.11 |
| T9 | `fulfillment_days` | Seller | Total PAYMENT_CONFIRMED → SHIPPED | 14 days | S12: `max_fulfillment_days` (30 days) | Escalation to admin (NOT auto-cancel — money involved). Admin: extend, refund, or suspend | 50%, 75% | A1.10 |

#### Post-Delivery Timeouts (Auto-Progression)

| # | Setting | Who Sets | Scope | Default | On Breach | Reminder | Ref |
|---|---------|----------|-------|---------|-----------|----------|-----|
| T10 | `auto_deliver_days` | Super Admin (S8) | SHIPPED → auto-DELIVERED if buyer doesn't confirm | 14 days | Auto-DELIVERED (buyer didn't confirm, system assumes received) | 50%, 75% | A1.3 |
| T11 | `auto_complete_days` | Super Admin (S9) | DELIVERED → auto-COMPLETED if buyer doesn't confirm receipt | 7 days | Auto-COMPLETED (buyer can open dispute before this) | — | A1.3 |

#### Payment Special Cases
- **Non-payer soft warning** (S15): buyer's `payment_window_hours` reduced to **50%** of seller's setting
- **Payment rejection retry**: timer **resets fully** after each PAYMENT_REJECTED → buyer gets fresh T7 per attempt
- **Max attempts** (seller sets, ceiling S7: 5): exceeded → escalation to admin, NOT auto-expire

### Why No Reopening
- Prevents infinite loops
- Inventory gets confused (stock released)
- Prices may have changed
- Support overhead

### Rules:
- [x] Negotiation timeout (per seller config) — T1, T2, T3
- [x] Quotation validity timeout (per seller config) — T4
- [x] Approval timeout (per seller config, S18 ceiling) — T5
- [x] Buyer decision timeout (per seller config, S10 minimum) — T6
- [x] Payment window timeout (per seller config, S13 ceiling) — T7
- [x] Seller response SLA (per seller config, S11 ceiling) — T8
- [x] Fulfillment timeout (per seller config, S12 ceiling) — T9
- [x] Auto-delivery timeout (Super Admin S8) — T10
- [x] Auto-complete timeout (Super Admin S9) — T11
- [ ] System reminders before expiry (notifications) — see G2
- [x] Expired = terminal, no reopening
- [x] Buyer must start new order/negotiation from scratch

---

## A1.9 Stock Reservation & Abuse Protection ✅ DECIDED

### Stock Reservation ✅ DECIDED

**Decision: Reserve at checkout, release on terminal states.**

#### How it works:
```
Checkout → DRAFT
  → Stock RESERVED (available decreases)
  → approval_timeout_hours starts

  Seller doesn't review → auto-EXPIRED → stock RELEASED ✅
  Seller rejects all → REJECTED → stock RELEASED ✅

  Seller approves → AWAITING_PAYMENT
  → Stock still reserved
  → payment_window_hours starts

  Buyer doesn't pay → EXPIRED → stock RELEASED ✅
  Buyer pays → PAYMENT_CONFIRMED → stock becomes SOLD ✅

  Partial approval → reserved quantity ADJUSTED to approved lines only
  → Rejected lines' stock RELEASED immediately
  → buyer_decision_timeout starts for remaining
  → Buyer doesn't respond → auto-CANCELLED → stock RELEASED ✅
  → Seller revokes line during AWAITING_BUYER_DECISION → revoked line's stock RELEASED immediately ✅
  → Seller revokes ALL lines → REJECTED → all stock RELEASED ✅
```

#### Stock Categories (seller dashboard):
| Category | Meaning |
|----------|---------|
| **Total** | Physical stock in warehouse |
| **Reserved** | Locked by orders in DRAFT through PAYMENT_SUBMITTED (including PAYMENT_REJECTED loop) |
| **Sold** | Orders in PAYMENT_CONFIRMED through SHIPPED |
| **Available** | Total - Reserved - Sold (what new buyers can order) |

#### Condition 1: Platform max limits (prevent unreasonable lock duration)
- `approval_timeout_hours` cannot exceed S18 `max_approval_timeout_hours` (default 72h). SLA guard at S11 (48h) triggers earlier
- `payment_window_hours` cannot exceed S13 `max_payment_window_hours` (default 48h)
- Maximum possible lock (direct approval path) = approval max + (payment max × payment attempts) = 72h + (48h × 3) = **9 days** with defaults. Worst case (S7=5) = 72h + (48h × 5) = **13 days**
- Maximum possible lock (partial approval path) = approval max + buyer_decision max + (payment max × payment attempts) = 72h + 72h + (48h × 3) = **12 days** with defaults. Worst case (S7=5) = 72h + 72h + (48h × 5) = **16 days**
- Seller controls all three — high-demand stock → short timeouts + fewer attempts

#### Condition 2: Automatic release (background job)
- System job runs every **5 minutes** checking all reservations
- Any order past its timeout → auto-cancel/expire → stock released immediately
- **Never** relies on user action to release stock
- Audit log for every release: `order_id`, `quantity_released`, `reason`, `timestamp`

#### Flood Protection (anti-abuse)
- **Limit**: max open orders per buyer per seller (`max_open_orders_per_buyer_per_seller`, S14, default 5). Note: The Trust Engine (A4.1) may reduce this limit to 2 for buyers whose trust score falls below `buyer_low_trust_threshold` (S27) via Policy Layer. Reversible — score recovery restores S14 default (see A4.1 Buyer Tightening)
- Prevents a buyer from creating many orders to intentionally lock a seller's stock
- Open = any non-terminal state (DRAFT through SHIPPED)
- Buyer exceeds limit → blocked from checkout for that seller: "You have X open orders with this seller. Complete or cancel existing orders first."
- Verified merchants only (unverified accounts get lower limits or blocked from large orders)

### Non-Payer Policy (buyer abuse protection) ✅ DECIDED
Buyers who repeatedly don't pay after orders are approved waste seller time and lock stock.

**Two levels:**
| Level | Trigger | Action |
|-------|---------|--------|
| Soft warning | 3 expired/cancelled-by-buyer orders within 30 days | Warning notification + `payment_window_hours` reduced to 50% of seller's setting for this buyer |
| Hard restriction | 5 expired/cancelled-by-buyer orders within 30 days | Buyer status = `RESTRICTED`. Blocked from checkout until platform admin reviews. Seller notified |

**Rules:**
- Counter is **global** — counts across ALL sellers, not per-seller. A buyer who cancels on 3 different sellers in 30 days hits the soft threshold. Purpose: catch serial non-payers who spread abuse across the platform
- Counter tracks orders that reached APPROVED or later but ended in EXPIRED or buyer-CANCELLED
- **Excluded:** `PAYMENT_MAX_ATTEMPTS_EXCEEDED` does NOT count — buyer attempted to pay (admin handles as escalation, not non-payment)
- Counter resets after 30 days of clean behavior
- Platform admin can manually lift restriction
- Super Admin controls thresholds:
  - S15: `non_payer_soft_threshold` (default 3)
  - S16: `non_payer_hard_threshold` (default 5)
  - S17: `non_payer_window_days` (default 30)


---

## A1.10 Shipping, Fulfillment & Delivery ✅ DECIDED

### Preparation Rules
- PAYMENT_CONFIRMED → READY is **seller-triggered** (seller clicks "Start Preparing")
- NOT automatic — seller may need hours/days to begin (especially B2B manufacturing)
- Buyer sees: PAYMENT_CONFIRMED = "seller got the money" vs READY = "seller is actively working on your order"
- Useful for stats: time from payment confirmation to preparation start

### Shipping Rules
- **No partial shipping at launch.** Seller must ship the entire order at once (all approved lines together)
- READY → SHIPPED = whole order
- Why no partial: avoids per-line shipment tracking, multiple tracking numbers, buyer confusion ("which package has what?"), and complex partial delivery confirmation
- **Future**: partial shipping can be added later as a feature flag without redesign

### Shipping Method (per order, seller chooses at SHIPPED)
| Shipping Method | Tracking # | Company Name | Est. Delivery Date |
|-----------------|------------|--------------|-------------------|
| Shipping company (Aramex, DHL, SMSA, etc.) | **Required** | **Required** | Optional |
| Local / seller-handled | N/A | N/A | **Required** |

- Seller selects shipping method when marking order as SHIPPED
- **Shipping company**: tracking number + company name mandatory. Buyer can track via tracking number
- **Local delivery**: no tracking number. Estimated delivery date **mandatory** so buyer knows when to expect it
- Buyer sees: "Your order was shipped. Estimated delivery: Feb 15"
- **No direct contact info** (phone/email) shared between buyer and seller — all communication through **platform messaging** to prevent off-platform deals
- Seller can set a **default shipping method** in their settings, overridable per order

### Fulfillment Timeout (safety net)
- Total time from PAYMENT_CONFIRMED to SHIPPED
- Seller sets `fulfillment_days` (1 to S12 ceiling, e.g., 14 days)
- Super Admin S12 `max_fulfillment_days` ceiling (default 30 days)
- If exceeded → order escalated to platform admin (NOT auto-cancelled — money is involved)
- Platform admin decides: extend deadline, force refund, or suspend seller
- Reminders to seller at 50% and 75% of their fulfillment_days

### Disputes (separate entity — NOT an order state)
- Buyer can open a **dispute** during DELIVERED window (before auto-complete) or after COMPLETED
- Disputes are a **separate entity** with their own lifecycle, linked to the order via `order_id`
- Same pattern as Inquiry/Quotation — keeps order state machine clean
- Order stays at DELIVERED or COMPLETED; dispute lives in its own table
- Dispute lifecycle details → see **A5 (Edge Cases)**
- **Complaints (A4.3)** are also a separate mechanism. Buyer can file a formal complaint starting at SHIPPED (for delivery issues) and at DELIVERED/COMPLETED for all categories. Complaints follow the A4.3/A4.4 verification process — they do NOT change order state. A complaint is a buyer feedback/accountability channel; a dispute is a formal resolution process


---

## A1.11 Seller Accountability & Suspension ✅ DECIDED

### Seller Response SLA (per step)
Every step where the seller must act has a response SLA:

| Step | Transition | What seller must do |
|------|-----------|-------------------|
| Review order | SUBMITTED → UNDER_REVIEW/APPROVED/REJECTED | Open and review |
| Verify payment | PAYMENT_SUBMITTED → CONFIRMED/REJECTED | Check payment proof |
| Start preparing | PAYMENT_CONFIRMED → READY | Click "Start Preparing" |
| Ship order | READY → SHIPPED | Ship and provide tracking/date |

**Two layers:**
- **Seller SLA** (`seller_response_hours`): seller's promise. Exceed → ranking drops
- **Super Admin max** (`max_seller_response_days` S11): hard ceiling. Exceed → escalation + strike toward S6

**Behavior:**
- Seller responds within own SLA → ranking goes up
- Seller exceeds own SLA but within Super Admin max → ranking drops, no escalation
- Reminder at 75% of Super Admin max
- Seller exceeds Super Admin max → escalation + 1 strike toward S6 threshold
- S6 threshold reached (e.g., 3 strikes) → platform admin investigates seller

### Escalation Definition
When an escalation is triggered (S11 breach, fulfillment timeout, S6 threshold):
- **Support ticket auto-created** and assigned to platform admin (shortest queue)
- Admin sees: seller name, order ID, which step is stuck, how long overdue, seller's strike count
- **Admin actions:**
  - Contact seller (demand response)
  - Extend deadline (with justification logged)
  - Force refund (post-payment cases) — see A2.5 for Phase X clarification: admin orders seller to refund via bank transfer, not system-initiated
  - Suspend seller (repeated offenses) — suspension follows the progressive ladder defined in A4.6 (WARNING → SOFT_BLOCK → TEMP_SUSPENDED → PERMANENT). Repeated SLA breaches may lead to violation V-S1 (A4.5)
- Buyer notified: "Our team is reviewing your order and will update you shortly"
- Escalation logged in audit: `order_id`, `escalation_reason`, `assigned_admin`, `timestamp`

### Seller Suspension — Impact on Active Orders ✅ DECIDED

When platform admin suspends a seller, all their active orders are affected based on whether money has been exchanged:

**Pre-payment orders (auto-cancel immediately):**
| Order State | Action |
|-------------|--------|
| DRAFT | Auto-CANCELLED, stock released, buyer notified |
| SUBMITTED | Auto-CANCELLED, stock released, buyer notified |
| UNDER_REVIEW | Auto-CANCELLED, stock released, buyer notified |
| AWAITING_BUYER_DECISION | Auto-CANCELLED, stock released, buyer notified |
| APPROVED | Auto-CANCELLED, stock released, buyer notified |
| AWAITING_PAYMENT | Auto-CANCELLED, stock released, buyer notified + warning: "Do NOT transfer money" |

**Money in transit (freeze — admin handles):**
| Order State | Action |
|-------------|--------|
| PAYMENT_SUBMITTED | Freeze order. Buyer may have already transferred. Platform admin handles manually |

**Post-payment orders (freeze — admin handles):**
| Order State | Action |
|-------------|--------|
| PAYMENT_CONFIRMED | Freeze order. Platform admin handles: force refund or transfer fulfillment |
| READY | Freeze order. Platform admin handles |

**Already shipped (don't touch):**
| Order State | Action |
|-------------|--------|
| SHIPPED | Order continues — already in transit. Buyer gets delivery. Admin monitors |

**Cancellation reason code:** `SELLER_SUSPENDED`

**Buyer notifications:**
- Cancelled orders: "Your order #X has been cancelled because the seller is no longer active on the platform. Contact support for assistance."
- Frozen orders: "Your order #X is temporarily on hold. Our team is reviewing it and will contact you shortly."

**Principle:** The moment money changes hands, automated decisions stop and humans take over.

### Buyer Suspension — Impact on Active Orders ✅ DECIDED

When platform admin suspends a buyer (A4.6 Level 3 or 4), all their active orders are affected:

**Pre-payment orders (auto-cancel immediately):**
| Order State | Action |
|-------------|--------|
| DRAFT | Auto-CANCELLED, stock released, seller notified |
| SUBMITTED | Auto-CANCELLED, stock released, seller notified |
| UNDER_REVIEW | Auto-CANCELLED, stock released, seller notified |
| AWAITING_BUYER_DECISION | Auto-CANCELLED, stock released, seller notified |
| APPROVED | Auto-CANCELLED, stock released, seller notified |
| AWAITING_PAYMENT | Auto-CANCELLED, stock released, seller notified |

**Money in transit or confirmed (admin handles):**
| Order State | Action |
|-------------|--------|
| PAYMENT_SUBMITTED | Admin reviews. If buyer already transferred → allow seller to verify normally. If no transfer → cancel |
| PAYMENT_CONFIRMED | Allow fulfillment to proceed — seller shouldn't lose the sale. Admin monitors |

**Post-payment in fulfillment (don't touch):**
| Order State | Action |
|-------------|--------|
| READY | Allow to proceed. Seller shouldn't suffer for buyer's suspension |
| SHIPPED | Allow to continue to DELIVERED/COMPLETED. Seller shouldn't suffer |
| DELIVERED | Allow to continue to COMPLETED. Seller can still receive payment |

**Cancellation reason code:** `BUYER_SUSPENDED`

**Seller notifications:**
- Cancelled orders: "Order #X has been cancelled because the buyer's account is no longer active. Stock has been released."
- Post-payment orders: "Order #X will proceed normally. Our team is monitoring the situation."

**Principle:** Same as seller suspension — the moment money changes hands, automated decisions stop and humans take over.

---


---

> ### Part V — Terminal & Reference

---

## A1.12 Terminal States ✅ DECIDED

### Terminal states:
| State | Reason Required | Can Reopen? |
|-------|----------------|-------------|
| REJECTED | Yes (reason_code) | No — new order needed |
| CANCELLED | Yes (reason_code) | No — new order needed |
| EXPIRED | Yes (APPROVAL_TIMEOUT or PAYMENT_TIMEOUT) | No — new order needed |
| COMPLETED | Yes (`completion_reason`) | No — order finished. Note: although terminal, COMPLETED triggers rating window (A4.2, S36=30 days) and complaint window (A4.3, S39=45 days). These are external processes — order state does not change |

### Delivery & Completion Reason Tracking ✅ DECIDED
DELIVERED and COMPLETED can each be triggered by buyer action or system auto-progression. Tracking which one enables analytics.

**Delivery reasons** (set on SHIPPED → DELIVERED transition):
| Code | Meaning |
|------|---------|
| `BUYER_CONFIRMED` | Buyer clicked "Order Received" |
| `AUTO_DELIVERED` | System auto-delivered after `auto_deliver_days` (buyer didn't confirm) |

**Completion reasons** (set on DELIVERED → COMPLETED transition):
| Code | Meaning |
|------|---------|
| `BUYER_CONFIRMED` | Buyer clicked "Confirm Receipt" |
| `AUTO_COMPLETED` | System auto-completed after `auto_complete_days` (buyer didn't confirm) |

**Analytics enabled:** % buyer-confirmed vs auto-completed, reminder effectiveness, `auto_deliver_days`/`auto_complete_days` tuning.

### No Reopening — Terminal Means Terminal ✅ DECIDED
- **No admin override to reopen terminal orders** — not at launch, not as a feature
- **Why:** Reopening creates conflicts — stock already released (may be re-reserved by another order), quotations may have been reused (G21 revert), buyer may have already re-ordered, audit trail becomes contradictory
- **For mistakes** (employee accidentally rejected, system bug cancelled):
  - Quotation reverts to ACTIVE automatically (G21) — buyer can re-order immediately
  - If quotation expired → seller contacts buyer, they re-negotiate. Fresh deal, clean records
  - Admin can create **compensation** (credit, manual adjustment) — never reopen the same order
- **For disputes** (after COMPLETED): handled via dispute lifecycle (A5) — order stays COMPLETED, dispute is separate entity
- **Future:** If needed, "admin clone order" (copies details into a new order with new ID) can be added without touching terminal state logic

### Key Rules:
- [x] No return from terminal state — admin handles errors through new orders or compensation ([scenario →](#sc-g54))
- [x] Every terminal state has a reason_code
- [x] Buyer must start new order if they want to try again

---

## A1.13 State Transition Matrix ✅ DECIDED

> **Authoritative source** for all valid state transitions. If the matrix and narrative text conflict, the matrix wins.
> Developers: every row = one code path. QA: every row = one test case.

### Order Transitions

| # | From | Action / Trigger | Actor | To | Reason Code | Notes |
|---|------|-----------------|-------|-----|-------------|-------|
| **DRAFT** | | | | | | |
| T-01 | DRAFT | All lines AUTO_APPROVED | System | APPROVED → AWAITING_PAYMENT | — | Auto, instant. APPROVED logged for audit (A1.5) |
| T-02 | DRAFT | Any line PENDING_REVIEW | System | SUBMITTED | — | Auto, instant. Seller notified (A1.5) |
| T-03 | DRAFT | Buyer cancels | Buyer | CANCELLED | `CHANGED_MIND` etc. | Free, no flag |
| T-04 | DRAFT | Seller suspended | System | CANCELLED | `SELLER_SUSPENDED` | Stock released, buyer notified |
| **SUBMITTED** | | | | | | |
| T-05 | SUBMITTED | Seller opens order | Seller | UNDER_REVIEW | — | — |
| T-06 | SUBMITTED | Seller rejects all lines | Seller | REJECTED | Per-line codes | UI shortcut: reason → "Apply to all" |
| T-07 | SUBMITTED | Buyer cancels | Buyer | CANCELLED | `CHANGED_MIND` etc. | Free |
| T-08 | SUBMITTED | Seller suspended | System | CANCELLED | `SELLER_SUSPENDED` | Stock released |
| T-09 | SUBMITTED | `approval_timeout_hours` expires | System | EXPIRED | `APPROVAL_TIMEOUT` | Stock released. Reminder at 75% of S11 |
| **UNDER_REVIEW** | | | | | | |
| T-10 | UNDER_REVIEW | Seller approves all lines | Seller | APPROVED → AWAITING_PAYMENT | — | APPROVED logged. Pass-through |
| T-11 | UNDER_REVIEW | Seller partial (some approved + some rejected) | Seller | AWAITING_BUYER_DECISION | — | Buyer notified. `buyer_decision_timeout` starts |
| T-12 | UNDER_REVIEW | Seller rejects all lines | Seller | REJECTED | Per-line codes | Same as T-06 |
| T-13 | UNDER_REVIEW | Buyer cancels | Buyer | CANCELLED | `CHANGED_MIND` etc. | Notify seller |
| T-14 | UNDER_REVIEW | Seller suspended | System | CANCELLED | `SELLER_SUSPENDED` | Stock released |
| T-15 | UNDER_REVIEW | `approval_timeout_hours` expires | System | EXPIRED | `APPROVAL_TIMEOUT` | Stock released |
| **AWAITING_BUYER_DECISION** | | | | | | |
| T-16 | AWAITING_BUYER_DECISION | Buyer accepts partial | Buyer | APPROVED → AWAITING_PAYMENT | — | APPROVED logged. Server-side recheck first (G50) |
| T-17 | AWAITING_BUYER_DECISION | Buyer rejects all | Buyer | CANCELLED | `CHANGED_MIND` etc. | = "reject all" |
| T-18 | AWAITING_BUYER_DECISION | `buyer_decision_timeout_hours` expires | System | CANCELLED | `BUYER_DECISION_TIMEOUT` | Implicit "reject all". Reminder at 75% |
| T-19 | AWAITING_BUYER_DECISION | Seller revokes ALL approved lines | Seller → System | REJECTED | Per-line codes | Auto on last revoke. Trust penalty on seller |
| T-20 | AWAITING_BUYER_DECISION | Seller revokes SOME approved lines | Seller | AWAITING_BUYER_DECISION | Per-line codes | Stays. Buyer sees updated partial. Timer continues |
| T-21 | AWAITING_BUYER_DECISION | Seller suspended | System | CANCELLED | `SELLER_SUSPENDED` | Stock released |
| **APPROVED** *(pass-through)* | | | | | | |
| T-22 | APPROVED | Auto-transition | System | AWAITING_PAYMENT | — | Instant. Logged in `order_state_history` |
| **AWAITING_PAYMENT** | | | | | | |
| T-23 | AWAITING_PAYMENT | Buyer submits payment proof | Buyer | PAYMENT_SUBMITTED | — | — |
| T-24 | AWAITING_PAYMENT | Buyer cancels | Buyer | CANCELLED | `CHANGED_MIND` etc. | BT-2 (A4.1) |
| T-25 | AWAITING_PAYMENT | Seller cancels | Seller | CANCELLED | `OUT_OF_STOCK` etc. | ST-3 (A4.1). Reason required |
| T-26 | AWAITING_PAYMENT | `payment_window_hours` expires | System | EXPIRED | `PAYMENT_TIMEOUT` | Stock released. Counts toward non-payer (S15-S17) |
| T-27 | AWAITING_PAYMENT | Seller suspended | System | CANCELLED | `SELLER_SUSPENDED` | + warning: "Do NOT transfer money" |
| **PAYMENT_SUBMITTED** | | | | | | |
| T-28 | PAYMENT_SUBMITTED | Seller confirms payment | Seller | PAYMENT_CONFIRMED | `SELLER_CONFIRMED` | Stock → SOLD |
| T-29 | PAYMENT_SUBMITTED | Seller rejects payment | Seller | PAYMENT_REJECTED | `WRONG_AMOUNT` etc. | Reason required |
| T-30a | PAYMENT_SUBMITTED | Admin force-confirms (evidence-based) | Admin | PAYMENT_CONFIRMED | `ADMIN_FORCE_CONFIRMED` | Requires: buyer bank proof + seller non-response/lying. Violation created on seller (V-S3, A4.5). See A2.5 conditions |
| T-30b | PAYMENT_SUBMITTED | Admin grants extra attempt | Admin | AWAITING_PAYMENT | — | Fresh window. Ticket remains open |
| T-30c | PAYMENT_SUBMITTED | Admin cancels (escalation) | Admin | CANCELLED | `ADMIN_CANCELLED` | With blame assignment. Does NOT count toward non-payer if buyer was trying |
| T-32 | PAYMENT_SUBMITTED | Seller suspended | System | FROZEN (stays) | `SELLER_SUSPENDED` | Admin handles manually. Money may be in transit. See A2.5 (Seller Suspended Post-Proof). Buyer gets N10 |
| **PAYMENT_REJECTED** *(pass-through)* | | | | | | |
| T-33 | PAYMENT_REJECTED | Attempts remaining | System | AWAITING_PAYMENT | — | `payment_window_hours` resets fully |
| T-34 | PAYMENT_REJECTED | Max attempts reached | System | FROZEN (stays at PAYMENT_SUBMITTED) | — | Escalation to admin. Ticket auto-created. See A2.5 for admin actions (T-30a/b/c) |

> **Payment model decisions** (method selection, proof upload rules, seller verification SLA, escalation actions, notifications N1–N10, N7b) → see **A2 (payment-model.md)**

| **PAYMENT_CONFIRMED** | | | | | | |
| T-35 | PAYMENT_CONFIRMED | Seller clicks "Start Preparing" | Seller | READY | — | Manual trigger |
| T-36 | PAYMENT_CONFIRMED | Seller suspended | System | FROZEN (stays) | — | Admin: force refund or transfer fulfillment |
| T-37 | PAYMENT_CONFIRMED | `fulfillment_days` exceeded | System | ESCALATION (stays) | — | Admin: extend, refund, or suspend. NOT auto-cancel |
| **READY** | | | | | | |
| T-38 | READY | Seller ships + tracking | Seller | SHIPPED | — | Tracking # + company (or est. date for local) |
| T-39 | READY | Seller suspended | System | FROZEN (stays) | — | Admin handles |
| T-40 | READY | `fulfillment_days` exceeded | System | ESCALATION (stays) | — | Admin handles. NOT auto-cancel |
| **SHIPPED** | | | | | | |
| T-41 | SHIPPED | Buyer confirms "Order Received" | Buyer | DELIVERED | `BUYER_CONFIRMED` | `delivery_reason` set |
| T-42 | SHIPPED | `auto_deliver_days` expires | System | DELIVERED | `AUTO_DELIVERED` | Reminders at 50%, 75%. `delivery_reason` set |
| **DELIVERED** | | | | | | |
| T-43 | DELIVERED | Buyer confirms receipt | Buyer | COMPLETED | `BUYER_CONFIRMED` | `completion_reason` set. Eligible for rating |
| T-44 | DELIVERED | `auto_complete_days` expires | System | COMPLETED | `AUTO_COMPLETED` | `completion_reason` set. Buyer can dispute before this |
| **TERMINAL** | | | | | | |
| — | REJECTED | — | — | — | — | No outgoing transitions |
| — | CANCELLED | — | — | — | — | No outgoing transitions |
| — | EXPIRED | — | — | — | — | No outgoing transitions |
| — | COMPLETED | — | — | — | — | No outgoing transitions. Disputes are separate entity (A5) |

### Special Cases

**FROZEN (not a state):** When seller is suspended post-payment or fulfillment timeout is exceeded, the order stays in its current state but is flagged for admin review. "FROZEN" means no automated transitions fire — admin must manually resolve (force refund, extend deadline, transfer fulfillment, or suspend seller).

**APPROVED pass-through:** T-22 is instant. The seller cancellation table lists APPROVED as cancellable, but the window is zero (instant transition to AWAITING_PAYMENT). In practice, seller cancellation happens at AWAITING_PAYMENT (T-25).

**PAYMENT_REJECTED pass-through:** T-33/T-34 are system-automated. The order briefly enters PAYMENT_REJECTED (logged in state history), then auto-transitions based on attempt count.

**S11/S6 escalation chain:** When seller exceeds `max_seller_response_days` (S11) at any step (T-05, T-28, T-35, T-38), system creates strike. After S6 strikes → admin intervenes. Admin may cancel → CANCELLED (`SELLER_NO_RESPONSE`). This applies to any state where seller must act — not shown as individual rows to avoid duplication.

### Reading the Matrix

- **Actor column:** who triggers the transition. "System" = automatic (timeout, auto-approval, suspension). "Buyer/Seller" = manual action. "Admin" = platform admin intervention
- **FROZEN/ESCALATION:** order stays in current state; admin handles. Not a real state transition
- **Pass-through states** (APPROVED, PAYMENT_REJECTED): logged in `order_state_history` but auto-transition immediately
- **Terminal states:** no rows starting from them. Once reached, order is final (see A1.12)

---

## A1.14 Settings Summary ✅ DECIDED

### Product-Level Settings (set by seller per product)
| Setting | Type | Description |
|---------|------|-------------|
| `negotiation_enabled` | boolean | Is this product negotiable? |
| `negotiation_min_quantity` | number | Minimum quantity to show "Negotiate Price" button |
| `requires_approval` | boolean | Does this product need seller approval when ordered? |
| `min_order_quantity` | number | MOQ — minimum quantity buyer must order for this product |

### Seller-Level Settings (general config per seller)
| Setting | Type | Constraint | Description | Example |
|---------|------|------------|-------------|---------|
| `max_negotiation_rounds` | number | ≥ 1 | Max rounds per negotiation | 5 |
| `negotiation_turn_timeout_hours` | number | ≥ 1 | Per-turn response window. Each response resets timer for other party. Reminder at 75% | 24 |
| `negotiation_timeout_hours` | number | ≥ 1 | Total ceiling for entire negotiation (never resets) | 48 |
| `auto_approve_negotiated` | boolean | — | Auto-approve order lines with agreed negotiation? | true |
| `quotation_valid_days` | number | ≥ 1 | How long agreed price stays valid after negotiation | 3 |
| `payment_window_hours` | number | 1 to S13 ceiling | Payment deadline after order approval | 48 |
| `max_active_negotiations` | number | 1 to S4 ceiling | Max concurrent negotiations per product **variant** per buyer | 3 |
| `negotiation_cooldown_days` | number | ≥ S5 floor | Days buyer must wait before re-negotiating same product **variant** after failure | 3 |
| `approval_timeout_hours` | number | 1 to S18 ceiling | Hours seller has to review order before auto-cancel | 24 |
| `min_order_amount` | number | ≥ 0 | Minimum order total value (0 = no minimum) | 500 |
| `payment_attempts` | number | 1 to S7 ceiling | Max payment proof submissions before escalation to platform admin | 3 |
| `buyer_decision_timeout_hours` | number | ≥ S10 floor | Hours buyer has to accept/reject partial approval before auto-cancel | 72 |
| `seller_response_hours` | number | 1h to S11 ceiling | Seller's own SLA — promised response time per step. Faster = better ranking | 24 |
| `fulfillment_days` | number | 1 to S12 ceiling | Total days seller allows from payment confirmation to shipped | 14 |

### Super Admin Settings
| # | Setting | Scope | Default | Reason |
|---|---------|-------|---------|--------|
| S4 | `max_active_negotiations_ceiling` | Global | 10 | Maximum value a seller can set for concurrent negotiations per product **variant** per buyer |
| S5 | `min_negotiation_cooldown_days` | Global | 1 | Minimum cooldown days seller must set after failed negotiation |
| S6 | `seller_no_response_escalation_threshold` | Global | 3 | Number of times seller breaches Super Admin max response time (on ANY step) before escalating to platform admin |
| S7 | `max_payment_attempts` | Global | 5 | Maximum value a seller can set for payment proof attempts |
| S8 | `auto_deliver_days` | Global | 14 | Days after SHIPPED before system auto-marks DELIVERED (if buyer doesn't confirm). Reminders at 50% and 75% |
| S9 | `auto_complete_days` | Global | 7 | Days after DELIVERED before system auto-completes order (if buyer doesn't confirm receipt) |
| S10 | `min_buyer_decision_timeout_hours` | Global | 48 | Minimum hours seller must give buyer to accept/reject partial approval. Seller sets from this minimum up |
| S11 | `max_seller_response_days` | Global | 2 | Maximum days seller has to respond at ANY step (review, payment confirm, start preparing, ship). Seller sets their own SLA from 1 hour up to this ceiling. Breach = strike toward S6 |
| S12 | `max_fulfillment_days` | Global | 30 | Maximum total days from PAYMENT_CONFIRMED to SHIPPED. Safety net. Exceeded = platform admin intervenes (force refund or suspend) |
| S13 | `max_payment_window_hours` | Global | 48 | Maximum payment window seller can give buyer. Prevents stock locked too long waiting for payment |
| S14 | `max_open_orders_per_buyer_per_seller` | Global | 5 | Maximum active (non-terminal) orders per buyer per seller. Flood protection against stock locking abuse |
| S15 | `non_payer_soft_threshold` | Global | 3 | Number of expired/buyer-cancelled orders in S17 window before soft warning (reduced payment window) |
| S16 | `non_payer_hard_threshold` | Global | 5 | Number of expired/buyer-cancelled orders in S17 window before buyer is RESTRICTED (blocked from checkout) |
| S17 | `non_payer_window_days` | Global | 30 | Rolling window in days for counting non-payment incidents |
| S18 | `max_approval_timeout_hours` | Global | 72 | Maximum hours seller can set for order review before auto-cancel. Prevents indefinite stock lock during review. Seller sets `approval_timeout_hours` from 1 to this ceiling |

### Super Admin Settings — Payment (A2)
| # | Setting | Scope | Default | Reason |
|---|---------|-------|---------|--------|
| S19 | `platform_checkout_enabled` | Global | false | Feature flag: is PLATFORM_CHECKOUT available system-wide. Phase X = off-platform bank transfer only |
| S20 | `default_currency` | Global | SAR | Platform-wide currency. All prices, orders, payments in this currency. Multi-currency deferred to Phase Y |

> Full details: A2.1 — Payment Model Selection

### Super Admin Settings — Pricing Engine (A3)
| # | Setting | Scope | Default | Reason |
|---|---------|-------|---------|--------|
| S21 | `max_price_lists_per_factory` | Per factory | 20 | Maximum number of price lists a factory can create. Prevents catalog bloat |
| S22 | `require_default_price_list` | Global | true | Enforce that every factory must have exactly one DEFAULT price list |
| S23 | `allow_overlapping_promotional_dates` | Global | false | Prevent date overlap between PROMOTIONAL lists for the same factory. Reduces pricing ambiguity |
| S24 | `max_price_ranges_per_product_per_list` | Per product/list | 10 | Maximum quantity ranges per product within a single price list |
| S25 | `max_bulk_rules_per_factory` | Per factory | 20 | Maximum bulk discount rules a factory can define |
| S26 | `allow_stackable_discounts` | Global | false | Allow stacking multiple bulk discount rules. Currently disabled — single best-discount-wins. Future phase |

> Full details: A3.1 (S21–S23), A3.2 (S24), A3.8 (S25–S26)

---

## A1.G Known Gaps / Open Questions

| # | Gap | Status | Notes |
|---|-----|--------|-------|
| G1 | Seller approval timeout | ✅ RESOLVED | `approval_timeout_hours` per seller. Reminder at 75%, auto-cancel at 100%, escalate if repeated (S6) |
| G2 | System reminders before expiry | ⚠️ PARTIAL | Seller approval reminder at 75% decided. General notification system for all timeouts TBD |
| G3 | APPROVED → AWAITING_PAYMENT transition | ✅ RESOLVED | APPROVED is a recorded pass-through state (logged in `order_state_history` for audit & stats). Auto-transitions to AWAITING_PAYMENT instantly |
| G4 | PAYMENT_REJECTED reason | ✅ RESOLVED | Mandatory. 6 standard codes: WRONG_AMOUNT, WRONG_ACCOUNT, UNREADABLE_PROOF, DUPLICATE_RECEIPT, EXPIRED_RECEIPT, OTHER |
| G5 | READY state trigger | ✅ RESOLVED | Seller manually clicks "Start Preparing". NOT automatic after payment confirmation |
| G6 | Shipping tracking requirements | ✅ RESOLVED | Shipping company = tracking # + company name mandatory. Local = estimated delivery date mandatory. No direct contact info shared |
| G7 | AWAITING_BUYER_DECISION timeout | ✅ RESOLVED | `buyer_decision_timeout_hours` per seller (min = S10: 48h). Auto-CANCELLED if no response |
| G8 | Cancellation reason codes | ✅ RESOLVED | Standardized codes: 5 buyer, 5 seller, 2 system-expiration, 6 system-cancellation. OTHER requires free text |
| G9 | Edit quantity on negotiated item | ✅ RESOLVED | Listed items: free edit. Negotiated: locked. Option A (add at listed price) or Option B (delete = lose price + cooldown + trust signal) |
| G10 | Pre-checkout seller status check | ✅ RESOLVED | Check #7 added: seller account must be active. If suspended → all seller's items blocked |
| G11 | Post-payment timeouts | ✅ RESOLVED | Two layers: per-step SLA (`seller_response_hours` + S11 ceiling) for ranking, fulfillment timeout (`fulfillment_days` + S12 ceiling) as safety net. S6 broadened to cover all steps |
| G12 | Stock reservation timing | ✅ RESOLVED | Reserve at checkout (DRAFT), release on terminal states. Seller controls duration via timeouts. Background job every 5 min. Stock dashboard: Total/Reserved/Sold/Available. Flood protection S14. Non-payer policy S15-S17. Rate limiting → B5.5. Score-based tightening → A4.1 |
| G13 | Seller suspension — active orders | ✅ RESOLVED | Pre-payment: auto-cancel (SELLER_SUSPENDED). PAYMENT_SUBMITTED: freeze (money in transit). Post-payment: freeze (admin handles). SHIPPED: don't touch. Principle: money exchanged → humans take over |
| G14 | Line rejection reason codes | ✅ RESOLVED | 6 standard codes: INSUFFICIENT_STOCK, DISCONTINUED, PRICING_ERROR, QUALITY_ISSUE, MOQ_NOT_MET, OTHER |
| G15 | Line-level audit fields | ✅ RESOLVED | 18 fields: line_state, price_source, price_resolution_source, quotation_id, locked_price, locked_quantity, line_total, compare_at_price, applied_discount_rule_id, bulk_discount_name/type/value/amount, rejection_reason_code/text, previous_line_state, reviewed_by, reviewed_at. Extended per A3 cross-doc GAPs 62/66/67 |
| G16 | Line states on order terminal | ✅ RESOLVED | Lines freeze in current state. Order state tells the story; line states show audit trail |
| G17 | Negotiation states — REJECTED redundant | ✅ RESOLVED | REJECTED removed. 4 states: OPEN, AGREED, EXPIRED, CANCELLED. Cooldown triggers on EXPIRED and CANCELLED. No "reject" action — you counter, agree, or walk away |
| G18 | Turn tracking in negotiation | ✅ RESOLVED | `waiting_for` field (SELLER/BUYER) flips each turn. Per-turn timeout (`negotiation_turn_timeout_hours`) resets each response. Total timeout (`negotiation_timeout_hours`) as ceiling. 75% reminder per turn. Fair blame: `expired_reason` = SELLER_NO_RESPONSE or BUYER_NO_RESPONSE |
| G19 | Seller suspension → negotiations/quotations | ✅ RESOLVED | OPEN negotiations → auto-CANCELLED (SELLER_SUSPENDED), no cooldown for buyer. ACTIVE quotations → auto-EXPIRED. In-cart quotations → "unavailable". No trust signal on buyer |
| G20 | Product deactivation → negotiations/quotations | ✅ RESOLVED | OPEN negotiations → auto-CANCELLED (PRODUCT_DEACTIVATED), no cooldown for buyer. ACTIVE quotations → auto-EXPIRED. In-cart quotations → "unavailable". Same for deleted/out-of-stock. No trust signal on buyer |
| G21 | Quotation reuse after order failure | ✅ RESOLVED | Order fails (REJECTED/CANCELLED/EXPIRED) → quotation reverts to ACTIVE with fresh `quotation_valid_days` timer. Order line keeps `quotation_id` as audit reference. Buyer can re-checkout immediately |
| G22 | Negotiated item stock shortage at checkout | ✅ RESOLVED | Stock < negotiated qty → system offers buyer reduced quantity at same negotiated price. Buyer accepts (qty adjusts down) or declines (stays in cart). No cooldown, no trust signal. Price stays locked |
| G23 | Payment window reset on PAYMENT_REJECTED | ✅ RESOLVED | Timer resets fully after each rejection. Buyer gets fresh `payment_window_hours` per attempt. Max lock = window × attempts (capped by S7 + S13) |
| G24 | Negotiate-from-cart: incomplete update spec | ✅ RESOLVED | On AGREED, system transforms cart item: price, quantity (locked), price_source = NEGOTIATED, quotation_id linked, quantity edit disabled. Not just price update |
| G25 | Pre-checkout partial failure behavior | ✅ RESOLVED | Any check fails → entire checkout blocked. Failed items highlighted red with reason. Buyer must deselect and re-submit. No auto-exclusion. B2B = buyer explicitly controls |
| G26 | Escalation definition for post-review steps | ✅ RESOLVED | Escalation = auto-created support ticket assigned to admin. Admin sees stuck step + overdue time. Actions: contact seller, extend deadline, force refund, suspend. No auto-cancel post-payment — human judgment needed |
| G27 | Non-payer counter scope | ✅ RESOLVED | Global — counts across ALL sellers. Buyer who cancels on 3 different sellers in 30 days hits soft threshold. Catches serial non-payers who spread abuse across platform |
| G28 | PAYMENT_MAX_ATTEMPTS_EXCEEDED handling | ✅ RESOLVED | Max attempts → escalate to admin (NOT auto-cancel). Money may have been transferred (3 scenarios: buyer mistake, buyer abuse, seller mistake/deception). Admin confirms payment or cancels with blame. Does NOT count toward non-payer counter |
| G29 | Negotiation flow diagram outdated | ✅ RESOLVED | Updated to show 3 limits: max_negotiation_rounds, negotiation_turn_timeout_hours per turn, negotiation_timeout_hours total. Wording clarified |
| G30 | PAYMENT_SUBMITTED not in stock categories | ✅ RESOLVED | Reserved expanded to DRAFT through PAYMENT_SUBMITTED (including PAYMENT_REJECTED loop). Payment not confirmed = still reserved, not sold |
| G31 | Max stock lock calculation outdated | ✅ RESOLVED | Updated: max lock = approval_max + (payment_max × attempts). Defaults = 8 days. Absolute worst (S7=5) = 12 days. Was incorrectly "4 days" before G23 payment retry |
| G32 | Seller "reject all" at SUBMITTED/UNDER_REVIEW ambiguity | ✅ RESOLVED | SUBMITTED/UNDER_REVIEW → REJECTED (per-line reason required). APPROVED/AWAITING_PAYMENT → CANCELLED (order-level reason). UI shortcut: select reason for first line → "Apply to all other lines" button |
| G33 | `max_active_negotiations` scope mismatch | ✅ RESOLVED | A1.1 said "per variant", A1.14/S4 said "per product". Aligned to **per product variant per buyer** everywhere. Each variant = separate cart line = separate negotiation limit |
| G34 | Partial approval: buyer doesn't see recalculated total | ✅ RESOLVED | Added Buyer Partial Approval Screen spec: approved lines normal, rejected lines greyed/strikethrough with reason, "Original total: X → Approved total: Y" shown prominently. Full clarity before Accept/Reject |
| G35 | Negotiate button behavior during/after cooldown not explicit | ✅ RESOLVED | During cooldown: button disabled (greyed) with tooltip "Available again in X days" — on both product page and cart. After cooldown: re-enabled automatically. Scope: per variant per buyer per seller |
| G36 | Seller disables `negotiation_enabled` → active negotiations/quotations | ✅ RESOLVED | OPEN negotiations → auto-CANCELLED (`NEGOTIATION_DISABLED`), no cooldown, no trust signal. AGREED quotations → stay ACTIVE until expiry (seller already agreed). In-cart quotations → stay valid until expiry. Only future negotiations blocked |
| G37 | Max stock lock calculation missing `buyer_decision_timeout` | ✅ RESOLVED | Added partial approval path: approval + buyer_decision + (payment × attempts). Defaults: 11 days. Worst case (S7=5): 15 days. Direct path unchanged: 8/12 days |
| G38 | Cooldown scope mismatch in A1.4 | ✅ RESOLVED | A1.1 said "same product", A1.2 said "per product variant". Aligned A1.1 to "same product **variant**" — consistent everywhere |
| G39 | Negotiate button "removed" vs "disabled" contradiction | ✅ RESOLVED | A1.2 line said "removed" after failure, but cooldown section said "disabled". Changed to "disabled" consistently — greyed out during cooldown, re-enabled after |
| G40 | APPROVAL_TIMEOUT terminal state inconsistency | ✅ RESOLVED | Timeouts (nobody acted) → EXPIRED: APPROVAL_TIMEOUT, PAYMENT_TIMEOUT. Active decisions → CANCELLED: BUYER_DECISION_TIMEOUT (implicit reject), PAYMENT_MAX_ATTEMPTS_EXCEEDED, SELLER_NO_RESPONSE, SELLER_SUSPENDED. Flow diagram + reason codes table split accordingly |
| G41 | `min_order_amount` not re-validated after partial approval | ✅ RESOLVED | When seller submits partial approval and approved total < min_order_amount → warning shown to seller with option to confirm or go back. Seller's explicit confirmation overrides their own minimum (informed decision, not silent override) |
| G42 | `negotiation_cooldown_days` in A1.9 still says "product" not "variant" | ✅ RESOLVED | G38 fixed A1.1 but missed A1.14. Updated to "same product **variant**" — now consistent everywhere |
| G43 | Can seller reject AUTO_APPROVED lines during review? | ✅ RESOLVED | Yes — seller sees ALL lines, can reject any (including auto-approved). Rejecting auto-approved = trust penalty (worse than rejecting PENDING_REVIEW). Better to reject early than cancel whole order later |
| G44 | Seller review screen — auto-approved lines display | ✅ RESOLVED | All lines visible. Auto-approved shown with "Auto-approved" badge, not locked. Pending lines actionable. Seller can change any line status |
| G45 | Rejected line's quotation stuck as USED in partially approved order | ✅ RESOLVED | Line rejected + has quotation_id → quotation reverts to ACTIVE immediately (fresh timer). Order continues with other lines. Buyer notified quotation is still valid. Covers partial approval case that G21 (order-level) didn't |
| G46 | Payment total wording: "APPROVED lines" vs "APPROVED + AUTO_APPROVED" | ✅ RESOLVED | A1.6 step 5 said "APPROVED lines only", key rule said "APPROVED + AUTO_APPROVED". Aligned step 5 to include AUTO_APPROVED |
| G47 | A1.3 flow diagram says "Seller reviews pending lines" — contradicts G43/G44 | ✅ RESOLVED | G43/G44 decided seller reviews ALL lines (auto-approved + pending). A1.5 was updated but A1.3 flow diagram was missed. Updated to "Seller reviews all lines (see A1.5)" |
| G48 | A1.6 doesn't mention `buyer_decision_timeout` | ✅ RESOLVED | A1.6 described partial approval steps but never mentioned timeout if buyer doesn't respond. Added step 7: auto-CANCELLED (`BUYER_DECISION_TIMEOUT`) after `buyer_decision_timeout_hours`. Cross-references A1.3 and A1.8 |
| G49 | Stock shortage quantity adjustment → `min_order_amount` re-validation not explicit | ✅ RESOLVED | After buyer accepts reduced quantity at checkout (stock shortage), system must re-run all pre-checkout validations on adjusted totals. If adjusted total < `min_order_amount` → buyer informed. Added to A1.1 key rules ([scenario →](#sc-g49)) |
| G50 | Seller can't act during AWAITING_BUYER_DECISION | ✅ RESOLVED | Changed from "N/A" to: seller can **revoke** individual approved lines (not cancel order). Reason required + trust penalty. Buyer notified + server-side recheck before buyer's Accept commits. All lines revoked → auto-REJECTED. Stock/quotation released immediately ([scenario →](#sc-g50)) |
| G51 | A1.3 flow diagrams missing seller revoke path | ✅ RESOLVED | G50 added seller revoke at AWAITING_BUYER_DECISION but flow diagrams weren't updated. Added: seller revokes all → REJECTED path in order flow. Added: seller revokes line → stock released in stock reservation flow |
| G52 | A1.3 line data fields can't distinguish rejected vs revoked | ✅ RESOLVED | With G43 (reject auto-approved) and G50 (revoke), lines can go AUTO_APPROVED→REJECTED or APPROVED→REJECTED. Added `previous_line_state` field to A1.3 — stores state before rejection. Trust engine uses it: PENDING_REVIEW→REJECTED = normal, AUTO_APPROVED→REJECTED(revoke) = worst penalty |
| G53 | A1.7 incomplete — only 3 of 11 timeouts documented | ✅ RESOLVED | A1.8 "Timeouts & Expiry" only had negotiation, quotation, payment window. Missing: approval_timeout, buyer_decision_timeout, seller_response SLA, fulfillment_days, auto_deliver_days, auto_complete_days, plus payment special cases. Replaced with comprehensive timeout matrix (T1-T11) covering all time-based rules. Fixed "After APPROVED" → "AWAITING_PAYMENT" wording |
| G54 | A1.8 admin override rule unchecked — open design question | ✅ RESOLVED | Decided: **no admin override to reopen terminal orders**. Reopening creates conflicts (stock released, quotations reused, buyer re-ordered). System already has safety nets: G21 quotation revert, fresh timers, buyer can re-order. Admin handles mistakes via new orders or compensation. Checked the rule, added "No Reopening" section ([scenario →](#sc-g54)) |
| G55 | COMPLETED/DELIVERED have no reason tracking | ✅ RESOLVED | COMPLETED and DELIVERED can be triggered by buyer or system. Without reason, can't measure buyer engagement. Added `delivery_reason` (BUYER_CONFIRMED / AUTO_DELIVERED) and `completion_reason` (BUYER_CONFIRMED / AUTO_COMPLETED). A1.8 table updated, A1.2 flow updated, reason codes section added ([scenario →](#sc-g55)) |
| G56 | A1.14 seller settings missing Constraint column + `payment_window_hours` missing S13 | ✅ RESOLVED | Seller settings had validation rules buried inconsistently in descriptions. `payment_window_hours` had no S13 ceiling reference at all. Added dedicated "Constraint" column showing min/max/Super Admin bound for every setting. Bounds moved from description text to Constraint column for consistency |
| G57 | `approval_timeout_hours` has no Super Admin ceiling | ✅ RESOLVED | Only pre-payment stock-locking setting without upper bound. Seller could set 720h (30 days) and lock stock during review. SLA+escalation takes ~6 days minimum to intervene manually. Added S18 `max_approval_timeout_hours` (default: 72h). Seller sets from 1 to S18 ceiling. Consistent with all other bounded settings |
| G58 | A1.9 Stock Reservation Condition 1 wrong after G57 — S11 instead of S18, all calculations off | ✅ RESOLVED | G57 added S18 (72h) as ceiling for `approval_timeout_hours` but A1.9 stock reservation still referenced S11 (48h). All max stock lock calculations were 1 day short. Fixed: S11→S18, direct defaults 8→**9 days**, direct worst 12→**13 days**, partial defaults 11→**12 days**, partial worst 15→**16 days** |
| G59 | T6 `buyer_decision_timeout_hours` has no reminder | ✅ RESOLVED | Other action-required timeouts (T5, T7, T10) have 75% reminders. T6 had "—" — buyer gets no warning as partial approval decision deadline approaches. Added 75% reminder to T6, consistent with T5/T7. Concrete item for G2 notification system |
| G60 | Seller cancellation at APPROVED/AWAITING_PAYMENT — resulting state undefined | ✅ RESOLVED | CANCELLED definition said "buyer or system" (excluded seller). Seller cancellation table didn't specify resulting state for APPROVED/AWAITING_PAYMENT. Flow diagram missing this path. Fixed: CANCELLED → "buyer, seller, or system", seller rows → "→ CANCELLED", flow diagram shows seller/buyer cancel at AWAITING_PAYMENT ([scenario →](#sc-g60)) |
| G61 | A1.8 rules checklist says "S11 ceiling" for T5, should be S18 | ✅ RESOLVED | G57 added S18 as ceiling for `approval_timeout_hours`. Timeout matrix T5 row was updated but rules checklist at bottom of A1.7 still said "S11 ceiling". Fixed to S18 |
| G62 | A1.1 flow diagram: EXPIRED missing "(after cooldown)" | ✅ RESOLVED | CANCELLED line said "(after cooldown)" but EXPIRED line didn't. Both trigger cooldown per A1.7. Added "(after cooldown)" to EXPIRED line for consistency |
| | | | **Cross-Document Analysis A1 ↔ A2 ↔ A3 (GAP 70–76)** |
| GAP 70 | A1.0 Related Documents missing A3 reference | ✅ RESOLVED | A1.0 only listed A2. Added A3 — Pricing Engine row with all cross-references (A1.2 pre-checkout, A1.4 price fields, A1.7 PRICING_ERROR, A1.14 S21–S26) |
| GAP 71 | A1.2 pre-checkout check #1 doesn't mention bulk discount | ✅ RESOLVED | Check #1 said "prices recalculated" but didn't mention A3.8 bulk discounts. Added: "Bulk discounts (A3.8) re-evaluated on current quantities" |
| GAP 72 | No order-level data fields table in A1 | ✅ RESOLVED | A1.4 had line-level fields but no table for order entity fields. Added 16-field order-level data fields table to A1.3: order_id, checkout_batch_id, buyer/seller_id, order_state, payment_method, seller_bank_account_snapshot (A2.1), order_total, currency (S20), cancellation codes, delivery/completion_reason, timestamps |
| GAP 73 | A2.2 stock shortage reference points to A1.1 instead of A1.2 | ✅ RESOLVED | Stock shortage checkout scenario is defined in A1.2 (Cart & Checkout), not A1.1 (Inquiry/Quotation). Fixed "(A1.1)" → "(A1.2)" in payment-model.md |
| GAP 74 | A1.4 `locked_price` description ambiguous for NEGOTIATED | ✅ RESOLVED | `locked_price` said "after bulk discount" but NEGOTIATED prices don't get bulk discount (BD6). Clarified: LISTED = priority-resolved + bulk discount; NEGOTIATED = quotation price as-is |
| GAP 75 | A1.2 no price-change warning at checkout | ✅ RESOLVED | Pre-checkout recalculates prices but if price changed since cart-add, buyer wasn't warned. Added check #10: system shows price-change warning, buyer must acknowledge. Negotiated exempt |
| GAP 76 | A2.2 payment settings don't mention non-payer 50% reduction | ✅ RESOLVED | A1.9 defines non-payer policy with halved payment window, but A2.2 payment settings section didn't cross-reference this. Added note: non-payer counter ≥ S15 → payment_window_hours halved |

---


---

## A1.SC Scenarios Reference

> Real-world scenarios linked from gaps and decisions. Explains *why* each rule exists.

<details id="sc-g33">
<summary><strong>SC-G33: max_active_negotiations scope (per variant per buyer)</strong></summary>

**Setup:** Ahmed wants to buy steel pipes from Omar's Factory. Product has variants: 2-inch and 3-inch. Omar set `max_active_negotiations = 3`.

1. Ahmed opens negotiation #1 for **2-inch** pipes (500 units) → OPEN ✅
2. Ahmed opens negotiation #2 for **2-inch** pipes (1000 units, different qty) → OPEN ✅
3. Ahmed opens negotiation #3 for **2-inch** pipes (200 units) → OPEN ✅
4. Ahmed tries negotiation #4 for **2-inch** pipes → **BLOCKED** (limit 3 reached for this variant)
5. Ahmed opens negotiation #1 for **3-inch** pipes (300 units) → **ALLOWED** ✅ (different variant, fresh counter)

**Why it matters:** Without "per variant" scope, Ahmed hitting the limit on 2-inch would block him from negotiating 3-inch — unfair. Each variant = separate product line = separate limit.
</details>

<details id="sc-g45">
<summary><strong>SC-G45: Quotation revert on line-level rejection (partial approval)</strong></summary>

**Setup:** Ahmed orders from Omar: Line 1 = Steel pipes 500 × $8 (negotiated, quotation #123) + Line 2 = Steel rods 200 × $15 (listed price).

1. Omar reviews: **approves** Line 2, **rejects** Line 1 (INSUFFICIENT_STOCK)
2. Order → AWAITING_BUYER_DECISION (partial approval)
3. Quotation #123 **reverts to ACTIVE immediately** (fresh `quotation_valid_days` timer)
4. Ahmed gets notification: "Your quotation for steel pipes at $8 is still valid for 3 days"
5. Ahmed accepts partial → pays for Line 2 only ($3,000)
6. Later, Omar restocks → Ahmed re-orders using quotation #123 at the same $8 price

**Why it matters:** Without revert, the quotation stays stuck as USED (tied to the rejected line). Ahmed would have to re-negotiate from scratch — wasting both parties' time on a price they already agreed on.
</details>

<details id="sc-g49">
<summary><strong>SC-G49: Stock shortage → min_order_amount re-validation</strong></summary>

**Setup:** Omar's Factory. Steel pipes $10/unit. `min_order_amount = $4,000`. Ahmed (merchant) wants to buy.

1. Ahmed adds **500 steel pipes** to cart → total = 500 × $10 = **$5,000** ✅ (above $4,000 min)
2. Ahmed clicks checkout
3. Pre-checkout validation: stock check finds only **350 units** available
4. System shows: "Only 350 of 500 available. Your negotiated price still applies. Checkout with 350?"
5. Ahmed accepts → quantity adjusts to 350 → new total = 350 × $10 = **$3,500**
6. System re-runs validations → **$3,500 < $4,000 min_order_amount** → **BLOCKED**
7. Ahmed sees: "Adjusted total ($3,500) is below seller's minimum order amount ($4,000). Add more items or remove this item."

**Why it matters:** Without re-validation, the $3,500 order would slip through — violating the seller's own minimum. The quantity adjustment changes the math; all checks must re-run on the new totals.
</details>

<details id="sc-g50">
<summary><strong>SC-G50: Seller revoke during AWAITING_BUYER_DECISION</strong></summary>

**Setup:** Omar's Factory. Ahmed orders 3 lines:
- Line 1: Steel pipes 500 × $8 (negotiated, quotation #123) — APPROVED by Omar
- Line 2: Steel rods 200 × $15 — REJECTED by Omar (quality issue)
- Line 3: Bolts 1000 × $2 — AUTO_APPROVED

Order → AWAITING_BUYER_DECISION. Ahmed has 72h to decide. Approved total = $6,000 (pipes + bolts).

1. **10 minutes later**, Omar's warehouse finds water damage on the pipes
2. Omar clicks **"Revoke Approval"** on Line 1 → reason: `DAMAGED_GOODS`
3. **Trust penalty** recorded on Omar (approved then revoked)
4. Quotation #123 **reverts to ACTIVE** immediately (fresh timer)
5. Stock for 500 pipes **released immediately**
6. Ahmed gets notification: "Seller updated order #1001. Please review."
7. Ahmed opens order → sees: Line 1 revoked (reason: damaged goods), Line 3 bolts still approved
8. Updated total: "Original: $7,000 → Current approved: $2,000"
9. Ahmed decides: accept bolts only ($2,000) or reject all

**Alternative — Omar revokes Line 3 too (all lines):**
- All approved lines revoked → Order auto-transitions to **REJECTED**
- Ahmed notified: "Seller revoked all approved items. Order rejected."
- `buyer_decision_timeout` cancelled — no decision needed

**Why it matters:** Without revoke, Omar sits 72 hours knowing he can't ship the pipes. Ahmed might accept partial, then Omar cancels at AWAITING_PAYMENT — wasting Ahmed's decision time. With revoke: Omar acts immediately, Ahmed sees reality, quotation is freed for reuse. Honest behavior, less time wasted.
</details>

<details id="sc-g54">
<summary><strong>SC-G54: Why no admin reopen on terminal orders</strong></summary>

**Setup:** Omar's Factory. Ahmed orders 500 steel pipes × $8 (negotiated, quotation #123). Order #1001.

1. Omar's new employee accidentally rejects order #1001 → **REJECTED**
2. Stock released (500 pipes available again). Quotation #123 reverts to **ACTIVE** (G21)
3. Omar calls support: "My employee made a mistake! Reopen #1001!"

**If admin could reopen (the problem):**
4. In the 2 hours since rejection, Ahmed already re-ordered using quotation #123 → order #1002 created, 500 pipes reserved
5. Admin reopens #1001 → tries to re-reserve 500 pipes → **conflict**: #1001 wants 500 + #1002 has 500 = 1000 needed, Omar only has 500
6. Quotation #123 is USED by #1002 but #1001 also claims it → data inconsistency
7. Audit trail: #1001 was REJECTED at 10:00, alive again at 12:00 → reports broken

**Without reopen (how it works):**
4. Admin tells Omar: "Ahmed already re-ordered (#1002) using the same quotation. Problem solved."
5. If Ahmed hadn't re-ordered yet: quotation #123 is ACTIVE → Ahmed checks out → new order #1003. Clean
6. If quotation expired: Omar contacts Ahmed, they re-negotiate. Fresh deal, clean records

**Why it matters:** The system already handles "oops" gracefully through quotation revert (G21). Reopening adds risk (stock conflicts, duplicate orders, broken audit trails) with zero benefit over "just re-order."
</details>

<details id="sc-g60">
<summary><strong>SC-G60: Seller cancels after approval — what state?</strong></summary>

**Setup:** Omar's Factory. Ahmed orders 500 steel pipes × $8 (negotiated, quotation #123). All lines auto-approved → AWAITING_PAYMENT. Ahmed has 48h to pay.

1. 30 minutes later, Omar's warehouse reports: pipes have a hairline crack — not safe to ship
2. Omar opens order #1001 → AWAITING_PAYMENT → clicks "Cancel Order" → reason: `DAMAGED_GOODS`
3. Stock released. Quotation #123 reverts to ACTIVE (G21). Ahmed notified

**Without clear resulting state:**
- Developer doesn't know: `REJECTED`? (contradicts approval — "how is it approved AND rejected?") `CANCELLED`? (definition says "buyer or system" — not seller). Developer invents `SELLER_CANCELLED` → 5 terminal states, all queries/reports/UI filters break.
- Flow diagram doesn't show this path → QA asks "is this even possible?" → cancellation table says yes → two documents disagree.

**With fix:** CANCELLED = "buyer, seller, or system." Reason code (`DAMAGED_GOODS`, `cancelled_by = seller`) tells WHO. One terminal state, clear audit trail, no ambiguity.

**Why it matters:** Every B2B platform has post-approval seller cancellations (damage discovered, stock error, supplier failed). Without a clear resulting state, developers pick the wrong one or invent a new one.
</details>

<details id="sc-g55">
<summary><strong>SC-G55: Why DELIVERED/COMPLETED need reason tracking</strong></summary>

**Setup:** Platform has 1000 completed orders this month. Super Admin wants to measure buyer engagement.

**Without reason tracking:**
- Order #1001 → DELIVERED (Ahmed clicked "Order Received") → stored: DELIVERED, no reason
- Order #1002 → DELIVERED (system auto after 14 days, Ahmed never clicked) → stored: DELIVERED, no reason
- Order #1003 → COMPLETED (Ahmed clicked "Confirm Receipt") → stored: COMPLETED, no reason
- Order #1004 → COMPLETED (system auto after 7 days) → stored: COMPLETED, no reason

All 4 look identical. Super Admin can't answer: "What % of buyers confirm delivery?" — unknown. "Are reminder notifications working?" — can't measure. "Should we adjust auto_deliver_days?" — no data.

**With reason tracking:**
- #1001 → delivery_reason = `BUYER_CONFIRMED`
- #1002 → delivery_reason = `AUTO_DELIVERED`
- #1003 → completion_reason = `BUYER_CONFIRMED`
- #1004 → completion_reason = `AUTO_COMPLETED`

Now: "70% auto-deliver → reminders aren't working, add push notification." Or: "90% auto-complete without dispute → auto_complete_days = 7 is correct."

**Why it matters:** Two simple fields on the order record, set automatically by the system. No user-facing changes. Enables data-driven tuning of timeout settings (S8, S9) and notification strategy.
</details>

---


---

## Notes / Findings Template
- **Finding:**
- **Where:** (state/transition)
- **Impact on real world:**
- **Fix suggestion:**
- **Owner:**
