# A2) Payment Model

## A2.0 Scope & Document Map

- Payment model selection (Phase X / Phase Y)
- Payment policy model (per seller)
- Payment method configuration (per factory)
- Seller bank account management
- Buyer classification impact on payment
- Revenue model reference
- Payment states & flow (cross-ref A1)

### Table of Contents

| # | Section | Topic |
|---|---------|-------|
| A2.1 | Payment Model Selection | Phase X/Y strategy, rejected Z, policies, bank details |
| A2.2 | Payment States & Flow | States, transitions, proof upload, rejection codes, retry |
| A2.3 | Seller Payment Verification SLA | Seller response deadline, reminders, escalation |
| A2.4 | Payment Notifications | All payment-related notification triggers (N1–N10, N7b) |
| A2.5 | Payment Escalation & Disputes | Admin investigation, available actions, constraints |
| A2.6 | Phase Y Placeholder | Known future questions, architecture guidance for B2 |

### Related Documents

| Document | What it covers | Key cross-references |
|----------|---------------|---------------------|
| **A1 — Order Lifecycle** (state-machine.md) | State machine mechanics, transitions, timeouts | A1.3 (payment states), A1.8 (payment timeouts), A1.9 (stock lock + non-payer), A1.13 (T-23 to T-34) |
| **A4 — Trust Engine** (trust/trust-engine.md) | Trust signals, violations, progressive suspension | A4.1 (signals ST-8, ST-9, ST-14, BT-6, BT-7, BP-1), A4.5 (V-S3, V-B3), A4.6 (suspension ladder) |
| **A0 — Foundations** (00_foundations.md) | Admin roles, settings registry | Support Admin, Trust/Moderation Admin roles |

### Relationship with A1

- **A1 defines HOW** — state machine mechanics, transitions, timeouts
- **A2 defines WHAT and WHY** — model decisions, policies, configuration

Payment states (`AWAITING_PAYMENT`, `PAYMENT_SUBMITTED`, `PAYMENT_CONFIRMED`, `PAYMENT_REJECTED`) are defined in A1.3. This document provides the business model context and configuration rules.

#### Specific A1 Cross-References

| A1 Section | What it defines for payment | A2 reference |
|------------|----------------------------|--------------|
| A1.1 | Product availability check at checkout — affects order total at AWAITING_PAYMENT | A2.1 (order total = adjusted checkout quantity) |
| A1.2 | Cart-to-order split (multi-seller) — each order = independent payment flow | A2.1 multi-seller payment coordination |
| A1.3 | Payment state definitions (4 states) | A2.2 provides business context |
| A1.8 | T7 `payment_window_hours` timeout framework, reminders | A2.2 retry logic, A2.4 (N2 reminder) |
| A1.9 | Stock lock calculation, non-payer policy (S14–S17), flood protection | A2.1 buyer classification |
| A1.11 | Seller accountability SLA, S6/S11 escalation chain | A2.3 seller verification SLA |
| A1.13 | State transition matrix — rows T-23 to T-30c (all payment transitions). T-30a/b/c = admin escalation actions | A2.2 payment flow, A2.5 escalation |
| A1.14 | Settings master table — includes S7 (max payment attempts), S13 (max payment window) | A2.2 payment settings (ceilings) |

---

## A2.1 — Payment Model Selection

### Strategy: Two-Phase Model

| Phase | Status | Description |
|-------|--------|-------------|
| **X** | **Current** | Off-platform bank transfer — buyer transfers directly to seller's bank account, uploads payment proof on the platform. Seller reviews proof and confirms or rejects. |
| Y | Future | In-platform payment gateway — disabled by Feature Flag. Marketplace Direct Settlement pattern (Stripe Connect / PayTabs Marketplace). Per-factory activation after agreement + KYC. Includes: payment intermediary, possible escrow, auto-verification. |
| ~~Z~~ | **Rejected** | Seller's own payment gateway (callback-based) — **Rejected:** different integration per seller, impossible to unify experience, tracking/reconciliation problems. |

### What the Platform Manages in Phase X

| Manages | Does NOT Manage |
|---------|-----------------|
| Payment states (State Machine) | Actual money transfer |
| Upload & storage of payment proof | Automated bank verification |
| Payment windows & deadlines | Escrow account |
| Payment attempts & retry policies | Commission (no commission in Phase X) |
| Escalation to platform admin on failure | Automated refunds |

### Why Bank Transfer First?

- **Launch Realism:** No contracts with payment gateways or financial licenses needed
- **Market Familiarity:** Bank transfer is the most common method in B2B transactions in the region
- **No Financial Risk to Platform:** Money moves directly between parties
- **Upgradeable:** Adding payment gateway later requires no state machine changes — only adding a new payment channel

> **Accepted Risk:** The platform cannot verify that the transfer actually occurred — relies on seller honesty when confirming. Escalation to platform admin (A2.5) covers dispute cases.

---

### Payment Policy Model

Payment policy is configured **per seller** (not per product).

| Policy | Flow | Phase |
|--------|------|-------|
| **`APPROVE_THEN_PAY`** | Seller approves order → buyer pays within window | **Phase X (current)** |
| `PREPAY_REQUIRED` | Buyer pays first → seller starts production | Future — requires state machine changes (skips/reorders approval step) |
| `CREDIT_ALLOWED` | Trusted buyers get deferred payment | Future — no proof upload, invoiced separately |

**Phase X implements `APPROVE_THEN_PAY` only.** State machine changes needed for `PREPAY` and `CREDIT` are deferred.

**Why seller-level, not product-level?**

- Payment is a financial/administrative decision, not a product attribute
- Same buyer ordering 3 products with 3 different payment policies = chaos
- Difficult to manage risk at product level
- Industry standard: seller-level policy with buyer-type overrides

---

### Payment Method Configuration

Two-level activation model:

```
Level 1: System-level capability (Super Admin)
    └── Is PLATFORM_CHECKOUT enabled globally? yes/no

Level 2: Factory-level activation (per seller)
    └── Does this factory have agreement? → activate for them
```

| Phase | Available Methods | Buyer Choice |
|-------|-------------------|--------------|
| **Phase X** | `BANK_TRANSFER` only | No choice — auto-assigned |
| **Phase Y** | `BANK_TRANSFER` + `PLATFORM_CHECKOUT` (per factory) | Buyer sees factory's enabled methods and picks one |

**Rules:**

- Seller defines which methods are available (from Super Admin's enabled list)
- Buyer chooses from seller's available methods at `AWAITING_PAYMENT`
- When only one method available → auto-assigned, no choice shown
- When multiple methods available → buyer sees all and picks one

**When does buyer choose?** At `AWAITING_PAYMENT` — NOT during checkout.

| Rule | Reason |
|------|--------|
| Choice happens at AWAITING_PAYMENT | Payment is a payment action, not an ordering action |
| Not at checkout | Seller may activate/deactivate methods between checkout and approval. AWAITING_PAYMENT ensures buyer sees latest available methods |
| Phase X impact | No choice — BANK_TRANSFER only, auto-assigned |
| Phase Y impact | Buyer opens "Pay Now" page → sees available methods → picks one → proceeds |

**Data structure requirements (→ B2):**

- `payment_methods` table — system catalog
- `factory_payment_methods` table — per-factory activation
- `order.payment_method` field — buyer's choice for this order

---

### Revenue Model Reference

| Phase | Revenue Model | Details |
|-------|---------------|---------|
| **Phase X** | Subscription only | Monthly fee for factory/merchant. No per-order commission. No financial complexity. |
| **Phase Y** | Subscription + Commission | `PLATFORM_CHECKOUT` enables automatic commission deduction |

**Why subscription first:**

- Reduces legal complexity
- No marketplace payment integration needed
- No KYC needed
- Build trust, test market, collect data first

> Subscription model details are **out of A2 scope**. Revenue model to be documented separately.

---

### Buyer Classification (Concept)

Three buyer tiers — payment impact deferred to future phases:

| Classification | Meaning | Phase X Impact |
|----------------|---------|----------------|
| `New Buyer` | First-time or low history | Label only — no payment differentiation |
| `Regular Buyer` | Repeated purchases, good record | Label only — standard terms |
| `Trusted Buyer` | High trust score | Label only — future: `CREDIT_ALLOWED` |

**Phase X:** Classification exists as a label only. Payment terms are uniform per seller settings. The only active differentiation is the **non-payer penalty** (A1: S15–S17):

| Level | Trigger | Consequence |
|-------|---------|-------------|
| Soft (S15) | 3 expired/buyer-cancelled orders in S17 window (30 days) | `payment_window_hours` reduced to **50%** of seller's setting |
| Hard (S16) | 5 expired/buyer-cancelled orders in S17 window (30 days) | Buyer **BLOCKED from checkout entirely** |

- Counter is **global** — counts across ALL sellers, not per-seller
- Rolling window (S17: 30 days) — old incidents drop off, buyer can recover
- Full rules: see A1.9

**Flood Protection (S14):** `max_open_orders_per_buyer_per_seller` (default: 5). Maximum active (non-terminal) orders per buyer per seller. Prevents intentional stock-locking abuse. Complements non-payer policy (S15–S17): S14 limits damage upfront, S15–S17 penalize repeat offenders after the fact. Note: The Trust Engine (A4.1) may reduce this limit to 2 for buyers whose trust score falls below `buyer_low_trust_threshold` (S27). See A1.9.

**Future:** Seller can override payment policy per buyer classification. `CREDIT_ALLOWED` unlocks for Trusted Buyers. Classification criteria defined in A4.7 (New Seller/Buyer Fairness): New = first S56 orders, Regular = score 40-79, Trusted = score 80+. Thresholds deferred to future configuration setting.

---

### Seller Bank Account Management

#### What the Buyer Sees at AWAITING_PAYMENT

| Field | Source |
|-------|--------|
| Bank name | Seller's default bank account |
| Account holder name | Seller's default bank account |
| IBAN / Account number | Seller's default bank account |
| Wallet number (if applicable) | Seller's default bank account |
| Amount to transfer | Order total |
| Order reference code | System-generated for traceability. Buyer should include in bank transfer memo. Format deferred to B2 |

#### Bank Account Registration Flow

```
Registration (fast — bank info OPTIONAL, can be entered or skipped)
    → Admin approves registration
    → Seller can browse, manage profile, view marketplace
    → BUT: cannot add products (factory) or sell (merchant) without approved bank info

    Path A — Bank info entered during registration:
        → Admin reviews bank info as part of registration review
            → Approved → Seller fully unlocked
            → Rejected (with reason) → Seller re-submits → Admin reviews again (no limit)

    Path B — Bank info skipped during registration:
        → Seller enters bank info later (from dashboard prompt)
            → Admin reviews & approves
                → Approved → Seller fully unlocked
                → Rejected (with reason) → Seller re-submits → Admin reviews again (no limit)
```

**Gate:** Seller **cannot add products (factory) or sell products (merchant)** until bank info is entered AND approved by admin. Other activities (browsing, profile management, marketplace viewing) are allowed without bank info.

**Who MUST provide bank info before operating:**

| Seller Type | When Required | What Is Blocked Without It |
|-------------|---------------|---------------------------|
| **Factory** | Before adding products | Cannot list any products in the marketplace |
| **Merchant** (selling) | Before selling products | Cannot activate selling capability |
| Merchant (buying only) | Not required | Can browse and buy as a buyer without bank info |

#### Admin Bank Info Review

| Rule | Decision |
|------|----------|
| Rejection reason required? | **Yes** — admin must provide reason code when rejecting |
| Re-submission limit? | **No limit** — seller can re-submit as many times as needed |
| Seller blocked during re-submission? | **Yes** — blocked from product/selling activities until approved |
| Admin review SLA? | Same admin review queue as registration — no separate SLA |

**Rejection reason codes:**

| Code | Meaning |
|------|---------|
| `INVALID_IBAN` | IBAN format is incorrect or doesn't pass validation |
| `MISMATCHED_NAME` | Account holder name doesn't match registered business name |
| `UNSUPPORTED_BANK` | Bank is not on the supported list |
| `INCOMPLETE_INFO` | Missing required fields |
| `OTHER` | Other reason — mandatory free text |

#### Bank Account Rules

| Rule | Decision |
|------|----------|
| When entered? | **Optional during registration** (fast registration). Can be added later from seller dashboard. Required before adding products (factory) or selling (merchant). |
| Admin approval required? | **Yes** — admin must approve before seller can add products or sell |
| Multiple accounts? | Yes — seller picks a default. Buyer sees only the default. |
| Validation? | IBAN format validation (algorithmic) + bank name from dropdown. No ownership verification (accepted risk). |
| Visibility to buyer? | Only at `AWAITING_PAYMENT` — not on seller profile |
| Change while orders in payment? | Allowed — but bank info is **snapshotted on the order** at `AWAITING_PAYMENT` entry. Change applies to future orders only. |
| Missing bank info? | System blocks product listing (factory) and selling (merchant) until provided and approved. Browsing and buying allowed. |

---

### Settings (A2.1)

| # | Setting | Level | Scope | Default | Description |
|---|---------|-------|-------|---------|-------------|
| S19 | `platform_checkout_enabled` | Super Admin | Global | `false` | Feature flag: is PLATFORM_CHECKOUT available system-wide |
| S20 | `default_currency` | Super Admin | Global | `SAR` | Platform-wide currency. All prices, orders, payments in this currency. Multi-currency deferred to Phase Y |
| — | `enabled_payment_methods` | Seller | Per factory | `[BANK_TRANSFER]` | Which payment methods this factory offers |
| — | `default_bank_account_id` | Seller | Per factory | First approved account | Which bank account buyer sees at payment time |

> Settings S7, S13 (payment attempts/window ceilings) are in A1.14. Settings S15–S17 (non-payer policy) are in A1.9.

### Currency (A2.1)

| Rule | Decision |
|------|----------|
| Phase X currency | Single currency, platform-wide. Set by Super Admin (`S20: default_currency`). Default: SAR |
| Order total | Always in platform currency |
| Proof amount verification | Seller checks amount in platform currency matches order total |
| Seller bank account | Must be in platform currency |
| Multi-currency | Deferred to Phase Y or later. Requires FX rates, conversion logic, risk allocation |

### Multi-Seller Payment Coordination (A2.1)

When buyer checks out with multiple sellers, cart splits into separate orders per seller (A1.2). Each order is independent.

| Rule | Decision |
|------|----------|
| Transfers | One per seller minimum. Buyer transfers to each seller's bank separately |
| Proof upload | One proof per order. Each order gets its own proof |
| Independent timers | Each order has its own `payment_window_hours` timer |
| Partial checkout success | Yes — some orders can succeed while others expire. Normal per A1 |
| Combined transfer to same seller | **Not allowed in Phase X.** One proof per order, amount must match order total. Keeps verification simple |

> Phase Y (PLATFORM_CHECKOUT) could support combined payment or multi-seller checkout — future scope.

---

## A2.2 — Payment States & Flow

> **Cross-reference:** Payment states are defined in A1.3. This section provides business context and rules.

### Payment States

| State | Decision Owner | Meaning |
|-------|---------------|---------|
| `AWAITING_PAYMENT` | Buyer | Payment window open — buyer must upload proof within `payment_window_hours` |
| `PAYMENT_SUBMITTED` | Seller | Buyer uploaded payment proof — awaiting seller review |
| `PAYMENT_CONFIRMED` | — | Seller confirmed receipt in bank account — order proceeds to fulfillment |
| `PAYMENT_REJECTED` | — | Seller rejected proof (**logged pass-through state**) — system auto-routes to retry or escalation immediately. No manual action needed. Buyer sees rejection notification (N5) and finds order at `AWAITING_PAYMENT` with fresh timer |

### Hard Gate

> **No order can enter `READY` without passing through `PAYMENT_CONFIRMED`.** System must reject any attempt to advance to `READY` from any other payment state. This is non-negotiable. In the normal flow, only the seller (factory admin or employee) can confirm payment. In escalation cases, admin can force-confirm under strict evidence-based conditions (see A2.5 T-30a) — this is the ONLY exception.

### Payment Flow

```
APPROVED
    │
    ▼  (automatic — logged transit state)
AWAITING_PAYMENT
    │
    ├─ Buyer uploads proof ──▶ PAYMENT_SUBMITTED
    │                              │
    │                              ├─ Seller confirms ──▶ PAYMENT_CONFIRMED ──▶ Fulfillment
    │                              │
    │                              ├─ Seller rejects ──▶ PAYMENT_REJECTED (auto pass-through)
    │                              │                       │
    │                              │                       ├─ Attempts remaining ──▶ AWAITING_PAYMENT (timer resets)
    │                              │                       │
    │                              │                       └─ Attempts exhausted ──▶ Escalation to platform admin
    │                              │                            ├─ T-30a: Force-confirm (evidence-based)
    │                              │                            ├─ T-30b: Grant extra attempt
    │                              │                            └─ T-30c: Cancel with blame
    │                              │
    │                              └─ Seller suspended ──▶ FROZEN (admin handles — see A2.5 T-32)
    │
    ├─ Buyer cancels ──▶ CANCELLED (blamed on buyer — counts toward non-payer S15-S17)
    │
    ├─ Seller cancels ──▶ CANCELLED (blamed on seller — counts as strike toward S6)
    │
    ├─ Seller suspended ──▶ CANCELLED (SELLER_SUSPENDED)
    │   └─ URGENT notification to buyer: "Do NOT transfer money" (see N9)
    │
    └─ Timeout ──▶ EXPIRED (PAYMENT_TIMEOUT — stock released)
```

**Partial approval impact on payment:** When seller partially approves an order (A1.6), only approved lines proceed to `AWAITING_PAYMENT`. The order total reflects only approved lines. Rejected lines' quotations revert to ACTIVE immediately — buyer can create a new order from them without re-negotiating. Each resulting order has its own independent payment flow.

**Cancellation trust impact:**
- Buyer cancellation after APPROVED (including AWAITING_PAYMENT) counts toward non-payer incidents (S15–S17). See A2.1.4 and A1.9.
- Seller cancellation after APPROVED counts as a strike toward the seller accountability threshold (S6, see A1.11) and generates trust signal ST-3 (A4.1). Note: "trust violation" here refers to a trust signal, not a formal violation record (A4.5) — formal violations require admin creation.

### APPROVED → AWAITING_PAYMENT Transition

- `APPROVED` is a **logged transit state** — recorded in `order_state_history` for audit and statistics
- System moves order **automatically and immediately** to `AWAITING_PAYMENT`
- Buyer sees order at `AWAITING_PAYMENT` with **"Pay Now"** button
- No waiting at APPROVED state — immediate transition

**Stock shortage adjustment:** If available stock is less than negotiated quantity at checkout (A1.2), buyer can accept reduced quantity at the same negotiated price. The order total at `AWAITING_PAYMENT` reflects the **adjusted checkout quantity**, not the original negotiated quantity. No re-negotiation needed — price stays locked.

### Payment Proof — What the Buyer Uploads

| Field | Required | Details |
|-------|----------|---------|
| Receipt image (photo/scan) | Yes | Shows: amount transferred, account number, date/time, transaction number (if available) |

### Payment Proof — Upload Constraints

| Rule | Decision |
|------|----------|
| Accepted formats | JPG, PNG, PDF |
| Max file size | 5 MB per file |
| Files per upload | 1–3 files per proof submission |
| Storage | Platform storage — retained for audit |
| Visibility | Buyer (own), Seller (for review), Admin (escalation only) |
| Re-upload on retry | New upload per attempt. Previous proof preserved for audit trail |

### Seller Review

- Seller reviews proof manually
- Checks: does amount match order total? Is receiving account correct?
- Approves or rejects with **mandatory reason code**

### Payment Rejection Reason Codes

| Code | Meaning |
|------|---------|
| `WRONG_AMOUNT` | Amount doesn't match order total |
| `WRONG_ACCOUNT` | Transfer to wrong bank account |
| `UNREADABLE_PROOF` | Image unclear / cropped |
| `DUPLICATE_RECEIPT` | Same receipt used previously |
| `EXPIRED_RECEIPT` | Old transaction, not for this order |
| `OTHER` | Other reason — mandatory free text |

> **Trust impact:** Payment rejection history feeds into buyer trust signal **BT-6** (Payment proof rejection rate, MEDIUM severity, A4.1). High rejection rates across orders may indicate careless uploading, fraudulent proofs, or persistent payment problems — affecting buyer classification over time. When payment is confirmed on the buyer's first proof submission (attempt 1 of `payment_attempts`), this generates positive trust signal **BP-1** (A4.1).

### Retry Logic on Rejection

| Rule | Details |
|------|---------|
| Timer reset | On each rejection, `payment_window_hours` timer **resets fully** — buyer gets fresh complete window |
| Maximum attempts | `payment_attempts` set by seller (1 to S7=5). Default: 3 |
| Worst case stock lock | See A1.9 — includes approval phase + all payment retry windows. A2 does not own this calculation |
| On attempts exhausted | **Not auto-cancelled** — order stays at PAYMENT_SUBMITTED (FROZEN flag per A1.13 T-34). Admin receives escalation ticket. See A2.5 for admin actions (T-30a/b/c) |

**What counts toward non-payer policy (S15–S17) vs. what does NOT:**

| Counts (non-payment) | Does NOT Count (buyer was trying) |
|-----------------------|-----------------------------------|
| `PAYMENT_TIMEOUT` — window expired, buyer never uploaded proof | `PAYMENT_MAX_ATTEMPTS_EXCEEDED` — buyer uploaded proofs, seller rejected all → escalation |
| Buyer cancellation at `AWAITING_PAYMENT` | Escalation to admin — buyer attempted to pay, fault is unclear |

> **Rule:** A buyer who uploads 5 proofs and gets rejected 5 times was **trying to pay**. Penalizing them as a non-payer is unfair — admin must investigate who is at fault (see A2.5).

### Payment Settings

| Level | Setting | Range | Default | Description |
|-------|---------|-------|---------|-------------|
| Seller | `payment_window_hours` | 1 – S13 | 48 | Hours deadline for uploading payment proof |
| Seller | `payment_attempts` | 1 – S7 | 3 | Number of attempts before escalation |
| Super Admin | `S7: max_payment_attempts` | Global | 5 | Ceiling for payment attempts |
| Super Admin | `S13: max_payment_window_hours` | Global | 48 | Ceiling for payment window — prevents stock locked too long |

> **Non-payer reduction:** When a buyer's non-payer counter ≥ S15 `soft_threshold` (A1.9), their `payment_window_hours` is **halved** (rounded up). Example: normal 48h → 24h. This reduction is enforced by the Trust Engine Policy Layer (A4.1 buyer tightening) based on A1.9 non-payer counter data. This reduces stock lock duration for repeat non-payers while still giving them a chance to pay.

> **After `PAYMENT_CONFIRMED`:** Order enters fulfillment phase. Seller suspension (T-36) and fulfillment timeout (T-37) are defined in A1.10/A1.11 — not in A2 scope.

---

## A2.3 — Seller Payment Verification SLA

> **Cross-reference:** Generic seller response SLA is defined in A1.11. This section specifies payment-specific rules.

### Seller Response Deadline at PAYMENT_SUBMITTED

Seller must confirm or reject payment proof within `seller_response_hours` (seller sets, ceiling S11: 48h).

| Rule | Details |
|------|---------|
| Deadline | `seller_response_hours` applies to PAYMENT_SUBMITTED (same setting used for all seller response steps) |
| Ceiling | S11: `max_seller_response_days` = 2 days |
| Reminders | System reminds seller at 50% and 75% of deadline (see A2.4 notifications N4) |
| Non-response | Breach = strike toward S6 threshold + trust signal ST-9 (A4.1). Cumulative effect may lead to ranking drop via A4.1 seller tightening |
| Escalation | After S11 exceeded → escalation to platform admin + automatic strike |
| Repeated breaches | S6 threshold (3 strikes) → platform admin investigates → possible suspension |

**S6: `seller_no_response_escalation_threshold`** (default: 3)

- Counts strikes across **all seller response steps** — not just payment verification. Approval delay (A1.5), payment proof review (A2.3), preparation delay (A1.10), shipment delay (A1.10) all contribute to the same counter.
- After S6 strikes → platform admin investigates → possible suspension.
- Full framework: see A1.11 (Seller Accountability).

### What Seller Cannot Do

- Cannot ignore proof indefinitely — system enforces deadline
- Cannot skip to READY without confirming payment (Hard Gate — see A2.2)

---

## A2.4 — Payment Notifications

| # | Event | Recipient | Timing | Message Intent |
|---|-------|-----------|--------|----------------|
| N1 | Order enters AWAITING_PAYMENT | Buyer | Immediate | "Pay now — you have X hours" + seller bank details |
| N2 | Payment deadline approaching | Buyer | 75% of `payment_window_hours` | "X hours remaining to submit proof" |
| N3 | Proof uploaded (PAYMENT_SUBMITTED) | Seller | Immediate | "Buyer submitted proof — review required within X hours" |
| N4 | Seller review deadline approaching | Seller | 50% and 75% of `seller_response_hours` | "Proof awaiting your review — X hours remaining" |
| N5 | Payment rejected | Buyer | Immediate | "Proof rejected: [reason]. Attempt N of M. New window: X hours" |
| N6 | Final attempt warning | Buyer | On last retry entering AWAITING_PAYMENT | "This is your last attempt" |
| N7 | Payment confirmed by seller (T-28) | Buyer | Immediate | "Payment confirmed — seller will begin preparation" |
| N7b | Payment confirmed by admin (T-30a) | Buyer | Immediate | "Payment confirmed by admin review. Our team is managing your order and will update you on next steps." (Trust impact: ST-8 recorded on seller per A4.1, except when T-30a is due to seller suspension per T-32) |
| N8 | Payment expired (timeout) | Both | Immediate | Buyer: "Order expired." Seller: "Order expired — stock released" |
| N9 | Seller suspended (order at AWAITING_PAYMENT) | Buyer | Immediate | "URGENT: Seller is no longer active. Do NOT transfer money. Order cancelled. Contact support if you already transferred." |
| N10 | Seller suspended (order at PAYMENT_SUBMITTED) | Buyer | Immediate | "Seller account suspended. Your payment proof is under admin review. Do NOT worry — admin will investigate and protect your rights." |
| N11 | Escalation opened (max attempts or seller non-response) | Both | Immediate | Buyer: "Your payment case has been escalated to our admin team for review. We will update you within [SLA] hours." Seller: "A payment case on order #X has been escalated to admin review." |
| N12 | Admin requests seller bank verification during investigation | Seller | Immediate | "Our admin team is reviewing a payment case on order #X. Please check your bank account and respond within [deadline] hours." |

> Notification channel (email, push, in-app) is implementation detail — not specified here. All notifications must be logged for audit.

---

## A2.5 — Payment Escalation & Disputes

### When Escalation Triggers

1. **Max payment attempts exhausted** — buyer used all `payment_attempts`, seller rejected all proofs
2. **Seller non-response on proof** — seller exceeded `seller_response_hours` at PAYMENT_SUBMITTED (see A2.3)

### Admin Investigation Process

```
Escalation triggered
    → Admin receives case
        → Requests proof from buyer (transfer receipt, reference number)
        → Requests verification from seller (check bank account, provide statement)
        → Compares evidence (amount, date, reference)
            → Seller is wrong + not responding → admin force-confirms (T-30a) + violation on seller
            → Seller is wrong + responds → order seller to confirm themselves + violation
            → Buyer is wrong → cancel (T-30c, blame buyer) + trust signal BT-7 HIGH (A4.1) + admin may create V-B3 violation (A4.5) if evidence shows fabrication
            → Unclear → grant extra attempt (T-30b) or cancel + no blame
```

### Admin Available Actions

| Action | Result | When to Use |
|--------|--------|-------------|
| **Investigate & mediate** | Request proof from both parties, compare | Always the first step |
| **Force-confirm (T-30a)** | Order → PAYMENT_CONFIRMED (`ADMIN_FORCE_CONFIRMED`) + auto-violation on seller | Buyer evidence clear + seller non-responsive or caught lying. See conditions below |
| Grant extra attempt (T-30b) | Order → AWAITING_PAYMENT (fresh window) | Honest buyer mistake, needs another try |
| Order seller to verify | Instruct seller to check bank + set deadline | Seller may have missed the transfer |
| Record violation on seller | Create A4.5 violation: V-S3 (Payment Verification Fraud, SEVERE) for dishonesty, or V-S1 (SLA Persistent Breach, MEDIUM) for non-response pattern | Seller refusing to check or being deceptive |
| Record violation on buyer | Create A4.5 violation: V-B3 (Payment Fraud, SEVERE) | Buyer submitting fake/fabricated proofs |
| Cancel order + blame (T-30c) | Order → CANCELLED (`ADMIN_CANCELLED`) with blame on appropriate party | Unresolvable dispute |
| Suspend party (per A4.6 ladder) | Temporary suspension per A4.6 Progressive Suspension — admin advances user on the suspension ladder, not arbitrary | Repeated abuse pattern. See A4.6 for levels and process |
| **Force refund (Phase X)** | Admin orders seller to refund buyer via bank transfer + deadline + violation if refuses | Post-payment cancellation where buyer needs money back. See "Force Refund in Phase X Context" below |

### Admin Force-Confirm (T-30a) — Last Resort Override

In the normal flow, only the seller can confirm payment. However, if the seller **lies about not receiving money** or **refuses to respond**, the admin can force-confirm under strict conditions:

**ALL conditions must be true:**

| # | Condition |
|---|-----------|
| 1 | Escalation was triggered (max attempts OR seller non-response) |
| 2 | Buyer provides bank-issued transfer confirmation (not just screenshot) — showing: amount, recipient account, date, reference number |
| 3 | Amount matches order total |
| 4 | Recipient account matches seller's **registered bank account on file** |
| 5 | Seller was given 48h deadline to respond and failed — OR seller explicitly contradicted by evidence |

**Consequences of force-confirm:**

| Item | Detail |
|------|--------|
| Logged as | `ADMIN_FORCE_CONFIRMED` (distinct from seller's `SELLER_CONFIRMED`) |
| Violation created | Admin creates A4.5 violation as part of the T-30a action: V-S3 (SEVERE) for dishonesty, or V-S1 (MEDIUM) for non-response. This is admin-initiated (per A4.5 principle: violations are never fully automatic) — the T-30a action itself IS the admin judgment |
| Notification to seller | "Payment confirmed by admin based on buyer evidence. If you did not receive funds, contact support immediately with bank statement." |
| Post-confirm dispute | Seller can open dispute if they truly didn't receive money → admin re-investigates → if buyer faked evidence → reverse + suspend buyer |

### Seller Suspended Post-Proof (T-32)

When seller is suspended while order is at `PAYMENT_SUBMITTED` (buyer already uploaded proof, money may have been transferred):

| Rule | Detail |
|------|--------|
| Order state | Stays at PAYMENT_SUBMITTED — **FROZEN**. No auto-cancel (unlike T-27 at AWAITING_PAYMENT) |
| Why not cancel? | Buyer may have already transferred money. Cancelling = buyer loses money with no recourse |
| Buyer notification | N10: "Seller account suspended. Your payment proof is under admin review. Do NOT worry — admin will investigate." |
| Admin takes over | Admin reviews buyer's proof as if they were the seller |
| Admin options | (1) Evidence shows transfer → force-confirm (T-30a) → order proceeds, platform manages fulfillment or arranges refund mediation. (2) No transfer evidence → cancel (T-30c), no blame on buyer |
| Fulfillment after force-confirm | Platform decides: transfer to another seller, arrange direct fulfillment, or cancel + mediate refund. Case-by-case |

> **Key difference from T-27:** At AWAITING_PAYMENT (T-27), cancellation is safe — buyer hasn't paid yet (or gets warned not to). At PAYMENT_SUBMITTED (T-32), money may already be in seller's bank — cancellation without investigation would abandon the buyer.

### "Force Refund" in Phase X Context

> **Platform cannot execute refunds** — money is in seller's bank, not the platform's. "Force refund" means:
> 1. Admin orders the seller to refund buyer via bank transfer
> 2. Admin sets a deadline for the refund (e.g., 48h)
> 3. Seller must provide proof of refund transfer
> 4. If seller refuses → violation recorded + suspension threat
> 5. If seller ignores → suspension + legal escalation
>
> Phase Y (payment gateway) would enable actual system-initiated refunds. See Y4 in A2.6.

### What Admin Still CANNOT Do

- **Cannot confirm without evidence** — force-confirm requires documented proof from buyer's bank matching seller's registered account
- **Cannot confirm casually** — this is a last resort after investigation, not a shortcut
- Admin pressures seller first via investigation + violations + suspension threat. Force-confirm only when seller is unresponsive or caught lying.

> Phase X principle: **platform does not touch money**, but platform **protects buyers from dishonest sellers** when evidence is clear.

---

## A2.6 — Phase Y Placeholder (Future Payment Gateway)

> **Status:** Not decided. These are known future questions flagged so B2 (schema) designs extensible structures.

### What IS Decided (carry forward)

| Item | Decision | Source |
|------|----------|--------|
| Global feature flag | S19: `platform_checkout_enabled` = `false` | A2.1.2 |
| Per-factory activation | `factory_payment_methods` table with agreement + KYC | A2.1.2 |
| Pattern | Marketplace Direct Settlement (Stripe Connect / PayTabs Marketplace) | A2.1 |
| Revenue impact | Enables commission deduction — subscription + commission model | A2.1.3 |
| Buyer choice | When factory has both methods, buyer picks at AWAITING_PAYMENT | A2.1.2 |

### What Is NOT Decided (TBD — Phase Y)

| # | Question | Why it matters for Phase X architecture | Status |
|---|----------|----------------------------------------|--------|
| Y1 | **Commission deduction model** — auto-deduct from payment before settling to seller? Fixed rate or per-category? | Schema needs `commission_rate` field (per factory or per category). B2 should reserve it | TBD |
| Y2 | **KYC requirements** — what data is collected from seller for gateway onboarding? | Seller profile schema should accommodate KYC fields (even if hidden now) | TBD |
| Y3 | **Settlement timing** — instant to seller? Daily batch? Held until delivery confirmed? | Affects order completion logic and seller cash flow expectations | TBD |
| Y4 | **Refund capability** — Phase Y enables auto-refunds. Does this change cancellation flow? | A1 cancellation transitions may need new paths (CANCELLED → REFUND_PENDING → REFUNDED) | TBD |
| Y5 | **Escrow model** — hold payment until delivery? Until buyer confirms? Or settle immediately? | Fundamental trust model decision. Affects PAYMENT_CONFIRMED meaning | TBD |
| Y6 | **Partial payment / installments** — does Phase Y support splitting payment? | Schema and state machine implications if yes | TBD |
| Y7 | **Multi-currency support** — does Phase Y unlock multi-currency? FX rate source? | Pricing, order total, settlement currency all affected | TBD |

### Architecture Guidance for B2

Even though Phase Y is not decided, B2 should:

- Design `payment_methods` table as extensible (not hardcoded to BANK_TRANSFER)
- Reserve nullable `commission_rate` on factory/category
- Design `order.payment_method` as FK to catalog (not enum)
- Keep payment proof storage abstracted (Phase Y won't need proof upload for gateway payments)
- Ensure `order_state_history` can log gateway-specific metadata (transaction ID, gateway reference)
