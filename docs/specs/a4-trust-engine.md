# A4) Trust & Accountability Correctness — Trust Engine

> **Source documents:** A4 Trust Engine specification.
> Cross-references: A1 (state-machine.md), A2 (payment-model.md), A3 (pricing-engine.md)

## A4.0 Scope & Document Map

### What This Document Covers
The Trust Engine is the **reputation and accountability system** for InduMarket. It observes behavior from the Order State Machine (A1), Payment Model (A2), and Pricing Engine (A3) — and produces **trust scores, policy decisions, and progressive enforcement**.

### Key Architecture Rule (from B1)
> The Trust Engine **reads** events from other engines. It **never changes** order state directly. It enforces consequences via a **Policy Layer** (reduced privileges, badges, suspension recommendations). This ensures the Order State Machine remains deterministic and auditable.

### Table of Contents

| Section | Topic | Coverage |
|---------|-------|----------|
| A4.0 | Scope | This map |
| A4.1 | Trust Signals Definition | Seller signals (ST-1 to ST-15), buyer signals (BT-1 to BT-8), positive signals (SP-1 to SP-4, BP-1 to BP-3), severity, decay, anti-gaming, tightening, trust_daily definition, settings S27-S35 |
| A4.2 | Ratings Model | Who rates (buyer→seller only), when (COMPLETED + window), 6 dimensions (RD-1 to RD-6), per-order granularity, text reviews, seller reply, edit/delete policy, aggregation, fraud detection, settings S36-S38 |
| A4.3 | Complaints vs Support | Two channels (support vs complaint), who can file, eligibility (CE-1 to CE-4), one-per-order rule, lifecycle (OPEN→VERIFIED/REJECTED), auto-routing, resolution actions, notifications, settings S39-S44 |
| A4.4 | Verified Complaints Logic | Human verification workflow, evidence standards, seller response, decision outcomes (VERIFIED/REJECTED/CLOSED_INSUFFICIENT), severity tags (MINOR/STANDARD/SEVERE), pattern detection, appeal process, audit trail, settings S45-S47 |
| A4.5 | Violations Model | Violation vs signal vs complaint distinction, seller violations (V-S1 to V-S9), buyer violations (V-B1 to V-B5), severity levels, creation process (admin-only), aggregation windows (30/90/180/lifetime), escalation triggers, settings S48 |
| A4.6 | Progressive Suspension | No-fines policy, 4-level ladder (WARNING→SOFT_BLOCK→TEMP_SUSPENDED→PERMANENT), fast-track rules, active order handling during suspension, explainability, settings S49-S52 |
| A4.7 | New Seller Fairness | Cold start problem, "Under Evaluation" period (S33 orders), ranking protection (boost S53-S54), confidence intervals, new buyer default (S55), buyer classification tiers, edge cases, settings S53-S56 |
| A4.G | Known Gaps | Gap tracker (20 HIGH resolved, 87 MEDIUM resolved, LOW resolved) |

### Related Documents

| Document | What it covers | Key cross-references |
|----------|---------------|---------------------|
| **A1 — Order Lifecycle** (state-machine.md) | Order states, line items, cancellation rules, SLA, non-payer policy | A4.1 signals (ST-1 to ST-7, ST-13, ST-14, BT-1 to BT-5), A4.1 tightening |
| **A2 — Payment Model** (payment-model.md) | Payment proof, rejection, escalation, admin resolution | A4.1 signals (ST-8, ST-9, ST-14, BT-6, BT-7, BP-1), A4.5 violations (V-S3, V-B3) |
| **A3 — Pricing Engine** (pricing-engine.md) | Priority resolution, bulk discounts, PRICING_ERROR | A4.1 honesty signals (pricing accuracy) |
| **A0 — Foundations** (00_foundations.md) | Trust/Moderation Admin role definition | A4.4, A4.5, A4.6 admin workflows |
| **A5 — Edge Cases** (edge-cases.md) | Abuse scenarios, price disputes, disputes | A4.1 AG rules, ST-12/SP-4 (future disputes) |
| **B1 — Architecture** (system-design.md) | Dependency direction, event boundaries | B1.2 direction rule, B1.5 trust_daily consumption |
| **B2 — Data Model** (data-model.md) | Database schemas for trust entities | B2.3 trust tables (ratings, complaints, violations, trust_current, trust_daily, suspension) |
| **B3 — Audit** (audit-system.md) | Explainability, decision tracing | B3.3 trust calculation trace, score recalculation audit |
| **C3 — Trust UI** (trust-ui.md) | Frontend display of trust data | C3.1-C3.5 seller profile, ratings, complaints, buyer trust, suspension display |
| **D — Operations** (operational-readiness.md) | Monitoring, admin tools, rollout | D1 trust monitoring, D2 moderation tools |

### Scope Summary
- Public Trust Score + Breakdown (0-100 scale)
- Multi-dimensional Ratings (RD-1 to RD-6, 1-5 stars)
- Complaints vs Support (order-linked vs general)
- Only Verified complaints affect trust scores
- Violations & Progressive Suspension (4-level ladder)
- New Seller Fairness rules (cold start protection)

---

## A4.1 Trust Signals Definition ✅ DECIDED

### Core Principle (Trust Signals)
Both **buyers and sellers** have trust scores. Trust is **two-sided** — a B2B marketplace cannot function if only one side is accountable. Every signal is **event-driven**: the Trust Engine reads events from the Order State Machine (A1), Payment (A2), and Pricing (A3) — it **never changes order state directly** (see A4.0 Key Architecture Rule).

### Who Has a Trust Score

| Actor | Score Visible To | Purpose |
|-------|-----------------|---------|
| Seller (Factory/Merchant) | **Public** — any buyer can see | Helps buyers choose reliable sellers. Affects search ranking |
| Buyer (Factory/Merchant/Customer) | **Seller-visible only** — sellers see buyer score before accepting orders | Helps sellers assess payment reliability. NOT public |

> **Why buyer score is not public:** Buyers don't compete for attention — sellers do. Exposing buyer scores publicly creates stigma and discourages participation. Sellers see it when they need it (during order review, negotiation).

### Trust Score Categories

Each trust score is broken into **categories** so any score can be explained ("your responsiveness is dragging down your score"):

**Seller Trust Categories:**

| Category | What it measures | Weight |
|----------|-----------------|--------|
| **Reliability** | Order completion rate, cancellation rate after APPROVED, stock accuracy | Primary |
| **Responsiveness** | SLA compliance per step (A1.11), average response times | Primary |
| **Honesty** | Auto-approval honor rate, pricing accuracy (PRICING_ERROR frequency) | Secondary |
| **Quality** | Verified complaint rate, dispute outcome rate | Secondary |

**Buyer Trust Categories:**

| Category | What it measures | Weight |
|----------|-----------------|--------|
| **Payment reliability** | Payment completion rate, non-payer incidents (S15-S17), proof quality | Primary |
| **Commitment** | Cancellation rate after APPROVED, negotiation abandonment rate | Secondary |
| **Responsiveness** | Response time to partial approvals (buyer_decision_timeout usage) | Tertiary |

> **Weights are relative, not formulas.** "Primary" means this category contributes most to the overall score. Exact numeric weights are a Super Admin setting (S32 below) tunable without code changes.
>
> **Naming note for B2 implementers:** Buyer "Responsiveness" and seller "Responsiveness" are distinct fields. B2.3 uses a `buyer_` prefix for buyer category fields (e.g., `buyer_responsiveness_score`) to disambiguate.

---

### Seller Trust Signals (comprehensive)

Every seller action that affects trust. Grouped by source.

**From Order Lifecycle (A1):**

| # | Signal | Event Source | Severity | Rationale |
|---|--------|-------------|----------|-----------|
| ST-1 | Reject auto-approved line | A1.5 / A1.4 — seller rejects a line where `previous_line_state` = AUTO_APPROVED | **SEVERE** | Seller configured auto-approval, buyer trusted it, seller broke that trust. Worst trust signal for honesty |
| ST-2 | Revoke approved line during AWAITING_BUYER_DECISION | A1.7 (Seller Revoke) / A1.6 — seller revokes previously approved lines during AWAITING_BUYER_DECISION | **HIGH** | Approved then revoked wastes buyer's time. Revoking AUTO_APPROVED = worst penalty (ST-1 + ST-2 combined) |
| ST-3 | Cancel order after APPROVED/AWAITING_PAYMENT | A1.7 — seller cancels with reason code | **HIGH** | Buyer committed, stock was reserved, seller broke the deal |
| ST-4 | Reject all lines (SUBMITTED/UNDER_REVIEW/AWAITING_BUYER_DECISION → REJECTED) | A1.7 — seller rejects entire order (including full revoke at AWAITING_BUYER_DECISION per A1.13 T-19) | **LOW** | Legitimate business decision. Only becomes a signal if repeated frequently. Note: full revoke at AWAITING_BUYER_DECISION fires ST-2 per line then ST-4 for the overall rejection |
| ST-5 | SLA breach per step | A1.11 — seller exceeds `seller_response_hours` or S11 ceiling | **MEDIUM** | Slow seller hurts buyer experience. Repeated breaches escalate via S6 |
| ST-6 | Fulfillment timeout | A1.10 — order exceeds `fulfillment_days` ceiling → escalation triggered (NOT auto-cancel; money involved) | **CONTEXT** | Fires at escalation trigger. Admin determines if seller is at fault. If confirmed → HIGH. If force majeure → no signal. Similar to BT-7 admin-determination pattern |
| ST-7 | Line rejection rate | A1.4 — % of lines rejected across all orders | **MEDIUM** (when above threshold) | High rejection rate = stock inaccuracy or bait-and-switch |

**From Payment (A2):**

| # | Signal | Event Source | Severity | Rationale |
|---|--------|-------------|----------|-----------|
| ST-8 | Reject valid payment proof | A2.5 — admin force-confirms via T-30a after seller rejected valid proof | **SEVERE** | Deception or gross negligence. Admin-verified override = strongest evidence |
| ST-9 | Payment verification delay | A2.3 / A1.11 — seller exceeds payment verification SLA (same per-step framework as ST-5) | **MEDIUM** | Delays buyer's order. Same SLA framework as ST-5 |

**From Ratings & Complaints (A4.2/A4.4):**

| # | Signal | Event Source | Severity | Rationale |
|---|--------|-------------|----------|-----------|
| ST-10 | Rating received | A4.2 — buyer ratings after COMPLETED orders | **PROPORTIONAL** | Each rating (high or low) updates the running average for respective trust categories. Weight increases with rating volume |
| ST-11 | Verified complaint | A4.4 — complaint investigated and VERIFIED by admin | **HIGH** | Admin-confirmed problem. Strongest complaint signal |
| ST-12 | Dispute lost | A5 (future) — seller loses dispute resolution | **HIGH** | Objective evidence of seller fault |
| ST-13 | Negotiation non-response | A1.1 — seller lets negotiation expire via `SELLER_NO_RESPONSE` | **LOW** | Pattern of ignoring buyers. Repeated = Responsiveness concern |
| ST-14 | Admin-ordered cancellation (seller fault) | A1.7 / A2.5 — admin cancels order with `SELLER_NO_RESPONSE` or T-30c blame on seller | **HIGH** | Admin confirmed seller was at fault. More severe than SLA delay (ST-5) because admin had to intervene and cancel |
| ST-15 | Pricing error at checkout | A3.5 / A1.7 — NO_PRICE_FOUND error where product was listed but had no valid price in any active price list (seller-attributable only; system/infrastructure errors excluded) | **MEDIUM** | Seller misconfigured pricing. Feeds into Honesty category. Only counts when seller listed the product but failed to maintain valid pricing |

---

### Buyer Trust Signals (comprehensive)

Every buyer action that affects trust.

**From Order Lifecycle (A1):**

| # | Signal | Event Source | Severity | Rationale |
|---|--------|-------------|----------|-----------|
| BT-1 | Non-payment (EXPIRED at AWAITING_PAYMENT) | A1.9 — PAYMENT_TIMEOUT triggers EXPIRED (A1.8 T7). Specifically covers non-payment, not decision abandonment (BT-5 covers BUYER_DECISION_TIMEOUT separately) | **HIGH** | Stock was locked, seller's time wasted. Already tracked by S15-S17 non-payer counter |
| BT-2 | Cancel after APPROVED | A1.7 — buyer cancels at APPROVED or AWAITING_PAYMENT | **MEDIUM** | Legitimate but costly for seller. Repeated = pattern |
| BT-3 | Negotiation abandonment | A1.2 — buyer deletes agreed quotation from cart (loses negotiated price, cooldown applies, trust signal fires) | **LOW** | Signal per incident. Buyer agreed then walked away |
| BT-4 | Slow partial approval response | A1.6 — buyer takes >75% of `buyer_decision_timeout_hours` to respond | **LOW** | Holds seller's stock hostage. Only flagged when habitual |
| BT-5 | Buyer decision timeout (no response) | A1.6 — auto-CANCELLED via BUYER_DECISION_TIMEOUT | **MEDIUM** | Buyer ignored partial approval entirely. Worse than slow response |

**From Payment (A2):**

| # | Signal | Event Source | Severity | Rationale |
|---|--------|-------------|----------|-----------|
| BT-6 | Payment proof rejection rate | A2.2 — high % of PAYMENT_REJECTED attempts | **MEDIUM** | Could be careless (blurry photos, wrong amount) or fraudulent. Pattern matters more than single incident |
| BT-7 | PAYMENT_MAX_ATTEMPTS_EXCEEDED | A2.5 — admin resolves PAYMENT_MAX_ATTEMPTS_EXCEEDED escalation | **CONTEXT** | Does NOT auto-count as non-payer (A1.9 exclusion). Admin determines blame. If admin blames buyer → HIGH signal. If admin blames seller → no signal on buyer |
| BT-8 | Complaint abuse (AG-4 trigger) | A4.3/A4.4 — buyer accumulates ≥ S44 REJECTED complaints in 180 days, or single FABRICATED rejection | **HIGH** | Weaponizing complaint system damages sellers unfairly. Formal signal ensures buyer trust score reflects abuse pattern |

> **BT-7 is special:** The A2.5 escalation determines who's at fault. Trust Engine waits for admin resolution before recording the signal. No premature penalization.
>
> **A2.5 escalation outcome mapping:**
> - **T-30a** (force-confirm): Fires ST-8 on seller. No buyer signal.
> - **T-30b** (grant extra attempt): No trust signal on either party — honest mistake, fresh chance.
> - **T-30c** (cancel with blame on buyer): Fires BT-7 as **HIGH** + may count toward non-payer per admin decision.
> - **T-30c** (cancel with blame on seller): Fires ST-14 on seller. No buyer signal.
> - **T-30c** (cancel with no blame): No trust signal on either party.
>
> **Trust correction for wrongful force-confirm:** If a T-30a force-confirm is later reversed via post-confirm dispute (A2.5), the ST-8 signal on the seller is removed and replaced with V-B3 on the buyer per admin determination.
>
> **T-32 (seller suspended during payment):** When T-30a occurs due to seller suspension (T-32, A2.5), ST-8 does NOT fire — the seller did not actively reject valid proof. The suspension itself is the enforcement action. See A4.6 active order handling.
>
> **Buyer negotiation non-response:** Buyer non-response during negotiation (A1.1 `BUYER_NO_RESPONSE`) does not generate a trust signal. Negotiation is a pre-commitment stage with no cost to the seller beyond time. This is an intentional asymmetry with ST-13 (seller non-response), because sellers have a professional obligation to respond to business inquiries.

---

### Signal Severity Hierarchy

| Level | Meaning | Example |
|-------|---------|---------|
| **SEVERE** | Intentional or grossly negligent breach of trust. Immediate major score impact | ST-1 (reject auto-approved), ST-8 (reject valid proof) |
| **HIGH** | Significant reliability failure. Score drops noticeably | ST-3 (cancel after approved), BT-1 (non-payment) |
| **MEDIUM** | Pattern-dependent. Single incident = minor. Repeated = escalating | ST-5 (SLA breach), BT-2 (cancel after approved) |
| **LOW** | Minor negative signal. Only matters in aggregate | BT-3 (negotiation abandonment), ST-4 (reject all lines) |
| **PROPORTIONAL** | Impact scales with volume of data | ST-10 (average rating — more ratings = more weight) |
| **CONTEXT** | Depends on external resolution (admin decision) | BT-7 (max payment attempts — admin determines blame) |

---

### Time Windows & Decay

Trust signals are **not permanent**. Recent behavior matters more than old behavior.

| Window | Used For | Rationale |
|--------|----------|-----------|
| **30 days** | Non-payer counter (S15-S17 — already in A1.9) | Short window catches active abuse |
| **90 days** | Operational metrics (SLA compliance, completion rate) | Medium window shows reliable patterns |
| **180 days** | Violation history (A4.5) | Longer window for serious violations |
| **365 days** | Individual rating contributions to trust score | Recent ratings weighted more than old ones. Rating count (lifetime) never decays, but individual rating impact uses this window |
| **Lifetime** | Total completed orders, total rating count | Volume context — never decays |

> **Signal-to-window mapping by severity:** SEVERE and HIGH signals use the 180-day window. MEDIUM signals use the 90-day window. LOW signals use the 90-day window. PROPORTIONAL signals (ST-10 ratings) use the 365-day window. CONTEXT signals (ST-6, BT-7) use the window assigned after admin resolution (typically 180-day if confirmed HIGH).

**Decay rule:** Signals older than their window contribute at **25%** weight (S34) instead of 0%, for an additional period equal to their original window duration. This prevents cliff-edge score jumps when an old bad event falls out of the window.

> **Example:** Ahmed's factory had 3 SLA breaches 85 days ago. At day 90, instead of suddenly vanishing (and score jumping up), they contribute at 25% for another 90 days (matching the original 90-day window), then fully expire at day 180.

---

### Positive Signals (Score Boosters)

Trust isn't only about penalties. Good behavior **actively improves** scores:

**Seller Positive Signals:**

| # | Signal | Condition | Impact |
|---|--------|-----------|--------|
| SP-1 | Perfect order | Order completed with zero issues: no rejections, on-time at every step, no disputes | Score boost. Consecutive streaks = bonus |
| SP-2 | Fast response | Seller responds within their own SLA (not just under S11 ceiling) | Reliability boost |
| SP-3 | High rating received | Buyer rates 4+ stars on **RD-5 (Overall Satisfaction)** on completed order | Direct score improvement in Quality category |
| SP-4 | Dispute won | Dispute resolved in seller's favor | Quality confidence |

**Buyer Positive Signals:**

| # | Signal | Condition | Impact |
|---|--------|-----------|--------|
| BP-1 | Consistent payment | Buyer pays on first attempt, on time | Payment reliability boost |
| BP-2 | Prompt decision | Buyer responds to partial approval within 25% of timeout | Responsiveness boost |
| BP-3 | High order volume | Buyer completes many orders successfully | Volume trust — shows commitment to platform |

---

### Anti-Gaming Rules

Preventing manipulation of trust scores:

| Rule | What it prevents | How |
|------|-----------------|-----|
| AG-1 | Self-rating | Seller creates buyer account to rate themselves | **Same organization** cannot rate. IP/device fingerprint flagging for review |
| AG-2 | Rating bombing | Competitor creates fake orders to leave bad ratings | Ratings only on COMPLETED orders with actual fulfillment. Minimum order value for rating eligibility (S35, RE-3 in A4.2) prevents micro-order spam |
| AG-3 | Wash trading | Two accounts trade fake orders to boost completion rate | Unusual patterns flagged: same buyer-seller pair with high frequency and low variety. Admin review queue |
| AG-4 | Complaint abuse | Buyer files false complaints to damage seller | Only VERIFIED complaints affect score (A4.4). False complaints → complaint reversed + trust penalty on **buyer** |
| AG-5 | Score manipulation via cancellation | Seller cancels bad orders before completion to avoid low ratings | Cancelled orders still generate trust signals (ST-3). Cancellation rate is itself a signal |
| AG-6 | Rating timing manipulation | Withholding ratings to time their impact | Ratings locked after submission — no editing. Rating window expires (A4.2 defines window) |

---

### Score-Based Automatic Tightening

When trust drops below thresholds, the system automatically adjusts platform privileges. Trust Engine enforces these via **Policy Layer** — it does NOT change order state (B1 rule).

**Buyer Tightening:**

| Trigger | Action | Reversible? |
|---------|--------|-------------|
| Non-payer counter ≥ S15 (soft threshold) | `payment_window_hours` halved (A1.9, A2.2) | Yes — counter resets after S17 clean days |
| Non-payer counter ≥ S16 (hard threshold) | Buyer status = `RESTRICTED` — blocked from checkout (A1.9) | Yes — admin manual review lifts restriction |
| Buyer trust score < `buyer_low_trust_threshold` (S27) | `max_open_orders_per_buyer_per_seller` reduced to 2 (from S14 default 5) | Yes — score recovery restores default |
| Buyer trust score < `buyer_critical_trust_threshold` (S28) | New orders require **admin pre-approval** before entering DRAFT | Yes — score recovery removes requirement |
| Future phase | Low-trust buyers require deposit/advance payment | — |

**Seller Tightening:**

| Trigger | Action | Reversible? |
|---------|--------|-------------|
| Seller trust score < `seller_low_trust_threshold` (S29) | Search ranking penalty — products appear lower in results | Yes — score recovery restores ranking |
| Seller trust score < `seller_warning_trust_threshold` (S30) | **"Low Trust"** badge on seller profile (visible to buyers). This is a **cosmetic tightening badge**, NOT the A4.6 suspension WARNING level | Yes — score recovery above S30 removes badge immediately |
| S6 escalation threshold breached (3 SLA strikes) | Admin investigation — may lead to suspension (A4.6) | Depends on admin decision |
| Seller trust score < `seller_critical_trust_threshold` (S31) | New product listings require **admin pre-approval** | Yes — score recovery removes requirement |

> **Tightening ≠ Suspension.** Score-based tightening (this section) adjusts privileges automatically and reverses immediately when score recovers. Violation-based suspension (A4.6) is a formal admin process with minimum durations. The two systems are **independent** — a score-based "Low Trust" badge does NOT enter the A4.6 suspension ladder.
>
> **Thresholds are Super Admin settings** — see A4.1 Settings below. No hardcoded magic numbers.
>
> **Pricing and discount eligibility (A3.8):** NOT affected by trust tightening in Phase X. A RESTRICTED buyer (S16) is blocked from checkout entirely, so discount eligibility is moot. Future phases may introduce trust-gated discount access.
>
> **Relationship creation (A3.4):** A3.4 notes "Trust level may affect acceptance/rejection of relationship creation." This is deferred to a future phase — A4 does not currently gate relationship creation based on trust scores.

---

### Score Visibility & Transparency

| What | Who Sees It | Details |
|------|------------|---------|
| Seller overall score | Public | Single number on a **0–100 scale** (e.g., 85/100) + category breakdown. Note: trust score (0–100) is distinct from rating average (1–5 stars). Both are displayed on the seller profile |
| Seller category breakdown | Public | Reliability, Responsiveness, Honesty, Quality — each with a sub-score |
| Seller detailed signals | Seller only (own dashboard) | Which signals are hurting/helping, recommendations to improve |
| Buyer overall score | Seller + Admin only | Seller sees when reviewing orders or negotiations |
| Buyer category breakdown | Seller + Admin only | Payment reliability, Commitment, Responsiveness |
| Score change history | Account owner + Admin | Timeline of score changes with reasons |

> **Trust score scale:** Trust scores use a **0–100 scale**. Ratings use a **1–5 star scale**. These are distinct: the trust score is a composite of all signals (A4.1), while the rating average is the mean of RD-5 Overall Satisfaction stars. Both are displayed on the seller profile.
>
> **`trust_daily` snapshot:** The Trust Engine maintains a `trust_daily` snapshot that recalculates all active trust scores nightly. This is the canonical score used by Search/Ranking (B1.5), seller profiles, and tightening rule evaluation. Real-time signal events update an internal `trust_current` counter, but all external consumers read `trust_daily` to prevent volatile score fluctuations during business hours.
>
> **Explainability principle (B3.3):** Any user must be able to understand why their score is what it is. The dashboard shows: "Your Reliability score dropped because you cancelled 2 orders after APPROVED in the last 90 days."

---

### Integration Points (Event Sources)

How the Trust Engine reads events from other engines:

| Source Engine | Events Consumed | Trust Engine Action |
|--------------|----------------|-------------------|
| A1 — Order State Machine | State transitions (via `order_state_history`) | Records signals: completions (SP-1, BP-3), cancellations (ST-3, BT-1, BT-2), timeouts (ST-6, BT-5), rejections (ST-4), admin-ordered cancellations (ST-14), SLA data (SP-2, A1.11) |
| A1 — Line Items | Line state changes + `previous_line_state` | Detects auto-approved rejections (ST-1), revocations (ST-2), line rejection rate (ST-7) |
| A1 — Negotiation | Negotiation `expired_reason` = SELLER_NO_RESPONSE | Records ST-13 (negotiation non-response) |
| A1 — Non-payer counter | S15/S16 threshold breach | Reads S15/S16 breach → applies buyer tightening via Policy Layer |
| A1 — Partial approval | Buyer response time vs `buyer_decision_timeout_hours` | Records BT-4 (slow response), BT-5 (timeout), BP-2 (prompt response) |
| A2 — Payment | Payment proof submissions, rejections, admin resolutions (T-30a/b/c) | Records BT-6, BT-7, ST-8, ST-9, ST-14, BP-1 |
| A3 — Pricing Engine | PRICING_ERROR events at checkout (A3.5 GAP 69) | Records ST-15 (pricing error, seller-attributable only) |
| A4.2 — Ratings | New rating submitted | Records ST-10, SP-3 |
| A4.3/A4.4 — Complaints | Complaint verified/rejected | Records ST-11, BT-8 (complaint abuse via AG-4) |
| A5 — Disputes (future) | Dispute resolution outcome | Records ST-12 (seller loses), SP-4 (seller wins) |

> **Direction rule (B1.2):** A1 → events → A4 reads. Never A4 → changes → A1. Trust Engine produces **scores and policy decisions**, not state transitions.

---

### A4.1 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S27 | `buyer_low_trust_threshold` | 40 | Buyer score below this → reduced `max_open_orders` |
| S28 | `buyer_critical_trust_threshold` | 20 | Buyer score below this → orders require admin pre-approval |
| S29 | `seller_low_trust_threshold` | 50 | Seller score below this → search ranking penalty |
| S30 | `seller_warning_trust_threshold` | 35 | Seller score below this → "Low Trust" badge on profile |
| S31 | `seller_critical_trust_threshold` | 20 | Seller score below this → new products require admin pre-approval |
| S32 | `trust_score_category_weights` | JSON config | Weights per category (e.g., `{"reliability": 35, "responsiveness": 30, "honesty": 20, "quality": 15}`) |
| S33 | `min_orders_for_stable_score` | 5 | Minimum completed orders before score is considered "stable" (see A4.7 New Seller Fairness) |
| S34 | `signal_decay_grace_percent` | 25 | % weight for signals past their window (decay buffer) |
| S35 | `min_order_value_for_rating` | 100 | Minimum order total (in default currency) eligible for buyer rating (AG-2 anti-spam) |

> **S27-S35 continue the settings registry from S1-S26 (A0, A1, A2, A3).** All Super Admin controlled.

---

## A4.2 Ratings Model (Multi-dimension) ✅ DECIDED

### Core Principle (Ratings)
Ratings are the **primary buyer feedback mechanism** in InduMarket. They feed directly into seller trust scores (ST-10, SP-3 in A4.1) and are publicly visible on seller profiles. The system is designed for **honest, low-friction feedback** that resists gaming while providing actionable insights to sellers.

### Who Rates Whom

| Direction | Allowed? | Rationale |
|-----------|----------|-----------|
| **Buyer → Seller** | ✅ Yes | Primary feedback channel. Buyer experienced the service |
| **Seller → Buyer** | ❌ No | Buyer trust is derived from **automated signals** (BT-1 to BT-8 in A4.1). Explicit seller-to-buyer ratings create retaliation risk and add no information that signals don't already capture |

> **Why one-directional:** In B2B, sellers need buyer trust scores for payment risk assessment — but this is better served by automated signals (did buyer pay on time? did buyer cancel after approval?) than subjective ratings. Keeping ratings one-directional removes the #1 cause of rating gaming: retaliatory scoring.

### When Can a Buyer Rate

| Condition | Rule |
|-----------|------|
| **Trigger** | Order reaches **COMPLETED** state (buyer confirms receipt per A1.13 T-43, or auto-complete per A1.13 T-44) |
| **Window opens** | Immediately at COMPLETED |
| **Window closes** | After `rating_window_days` (S36, default: 30 days) from COMPLETED timestamp |
| **Before COMPLETED** | ❌ No rating. DELIVERED, CANCELLED, REJECTED, EXPIRED orders are **not ratable** |
| **AUTO_COMPLETED** | ✅ Ratable. Buyer received goods (auto-confirmed after `auto_complete_days`), experienced the service |
| **Reminders** | System sends rating reminder at **50%** and **80%** of rating window |
| **After window expires** | ❌ No late ratings. Period. Window is firm |

> **Why not rate CANCELLED/REJECTED?** Buyer didn't receive products. Rating product quality without receiving products is meaningless and gameable. Cancelled orders already generate trust signals (ST-3, ST-4, BT-1, BT-2 in A4.1).

### Rating Granularity: Per Order (not per line)

**Decision:** Rating is **per order**, not per order line.

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| Per order | Simple UX, higher completion rate, one seller experience per order | Can't distinguish product-level quality within an order | ✅ **Phase X** |
| Per line | Granular product feedback, per-SKU quality tracking | Complex UX (rate 15 lines?), low completion rate, same seller/delivery/communication for all lines | Future phase |

> **Note:** C3.2 (Trust UI) checklist mentions "one rating per order line." This is noted and may be revisited when building per-SKU quality analytics. For Phase X, per-order rating maximizes buyer participation while providing sufficient signal.

**If order has mixed experience:** Buyer reflects product variation in the text review and in the Product Quality dimension (average experience). The system captures enough signal per order.

### Rating Dimensions

**Always shown (required):**

| # | Dimension | What it measures | Maps to Trust Category |
|---|-----------|-----------------|----------------------|
| RD-1 | **Product Quality** | Did products match specifications, description, and expected standard? | Quality |
| RD-2 | **Order Accuracy** | Were quantities, items, and variants correct as ordered? | Honesty |
| RD-3 | **Delivery & Timeliness** | Was delivery on time and goods properly handled/packaged? | Reliability |
| RD-4 | **Communication** | Was seller responsive, professional, and helpful throughout? | Responsiveness |
| RD-5 | **Overall Satisfaction** | Overall experience — would you order from this seller again? | All (composite) |

**Conditionally shown (when applicable):**

| # | Dimension | Condition | Maps to Trust Category |
|---|-----------|-----------|----------------------|
| RD-6 | **Dispute Resolution** | Only shown if order had a **dispute** (A5) that reached resolution before rating | Quality |

> **RD-5 "Overall" is buyer-input, NOT calculated.** The buyer explicitly rates their overall experience. This can differ from the arithmetic average of RD-1 to RD-4 — a buyer might rate communication 2/5 but overall 4/5 because the product was excellent and that's what mattered. The system uses individual dimensions for trust category scores (A4.1) and the explicit overall for the displayed "seller rating."

> **RD-6 gating:** The Dispute Resolution dimension only appears if the order's dispute entity (A5) has status = RESOLVED. If dispute is still open at rating time, this dimension is hidden. Buyer can still rate the other 5 dimensions.

### Rating Scale

| Property | Value | Rationale |
|----------|-------|-----------|
| **Scale** | 1–5 stars (integers) | Industry standard, easy to understand, sufficient granularity for B2B |
| **Half stars** | ❌ No | Adds UI complexity. 1–5 is decisive enough |
| **Required dimensions** | RD-1 to RD-5 (all "always shown") | Partial ratings create misleading aggregates |
| **Optional dimensions** | RD-6 (conditional) | Only when applicable |
| **Neutral option** | No "N/A" per dimension | All required dimensions must be rated. If buyer can't assess a dimension (e.g., didn't interact with seller directly), they should rate based on their experience or skip the entire rating |

### Text Review

| Property | Rule |
|----------|------|
| **Required?** | Optional — buyer can submit stars-only |
| **Character limit** | 0–`rating_text_max_chars` characters (S37, default: 500) |
| **Visibility** | Public — shown on seller profile alongside star rating |
| **Language** | Buyer writes in their language. No forced language, no auto-translation |
| **Moderation** | Auto-flagged for: profanity filter, personal information (phone/email), promotional links. Flagged reviews enter admin review queue |
| **Admin action on flagged text** | Admin can `HIDE_TEXT` (stars remain) or `APPROVE` (false positive) |

### Seller Response to Ratings

| Property | Rule |
|----------|------|
| **Can seller respond?** | ✅ Yes — **one** public reply per rating |
| **Reply window** | `seller_reply_window_days` (S38, default: 30 days) from rating submission date |
| **Editing** | ❌ No editing after submission |
| **Character limit** | Same as buyer: `rating_text_max_chars` (S37) |
| **Moderation** | Same rules as buyer text — auto-flagged, admin review |
| **Visibility** | Public — shown directly below buyer's review |

> **Why allow seller response:** Sellers deserve the right to context. A buyer might leave "delivery was late" — seller can explain "buyer changed delivery address 3 times." Both perspectives visible. This is standard practice in B2B/B2C marketplaces and reduces buyer abuse of ratings.

### Edit & Delete Policy

| Action | Who | Allowed? | Details |
|--------|-----|----------|---------|
| **Edit rating** | Buyer | ❌ No | AG-6 (A4.1): ratings locked after submission. Prevents timing manipulation |
| **Delete rating** | Buyer | ❌ No | Prevents selective deletion to manipulate score |
| **Delete rating** | Seller | ❌ No | Seller cannot remove unfavorable reviews |
| **Hide text** | Admin | ✅ `HIDE_TEXT` | Hides review text only. **Star scores remain** in aggregation. Used for: policy violation (profanity, personal info, hate speech) |
| **Invalidate rating** | Admin | ✅ `INVALIDATE` | **Entire rating excluded** from trust score calculation. Stars and text hidden. Used for: confirmed gaming (AG-1 self-rating, AG-2 rating bombing, AG-3 wash trading) |
| **Reinstate** | Admin | ✅ `REINSTATE` | Reverses HIDE_TEXT or INVALIDATE. Used when admin review determines original was valid |

> **INVALIDATE vs HIDE_TEXT:** If the rating itself is fraudulent (fake account, gaming), invalidate it entirely. If the rating is legitimate but the text violates policy, only hide the text — the buyer's star scores still reflect a real experience.

### Rating Eligibility Requirements

All conditions must be true for a buyer to submit a rating:

| # | Requirement | Source |
|---|-------------|--------|
| RE-1 | Order state = **COMPLETED** | A1.3 / A1.12 (COMPLETED is a terminal state; other terminal states REJECTED, CANCELLED, EXPIRED are NOT eligible) |
| RE-2 | Current time within `rating_window_days` (S36) of COMPLETED timestamp | This section |
| RE-3 | Order total ≥ `min_order_value_for_rating` (S35) | AG-2 anti-spam (A4.1) |
| RE-4 | Buyer is the **actual buyer** on the order (`buyer_id` match) | Prevents org members rating on behalf |
| RE-5 | **No existing rating** for this order by this buyer | One rating per order |
| RE-6 | Buyer and seller are **not the same organization** | AG-1 self-rating prevention (A4.1) |

> **RE-3 rationale (AG-2):** Without a minimum order value, a competitor could place dozens of minimum-value orders and leave bad ratings. S35 default of 100 (in default currency) makes this attack expensive.

### Rating Aggregation & Display

**On Seller Profile (public):**

| Element | Calculation | Visible to |
|---------|------------|------------|
| **Overall score** | Weighted average of all RD-5 "Overall Satisfaction" ratings (weighted by recency per A4.1 decay rules) | Public |
| **Dimension breakdown** | Average per dimension (RD-1 to RD-4), using same decay weighting | Public |
| **Total ratings count** | Count of all valid (non-INVALIDATED) ratings | Public |
| **Rating distribution** | Histogram: count per star level (1★ to 5★) for RD-5 | Public |
| **Recent reviews** | 10 most recent ratings with text, paginated | Public |
| **"Under Evaluation"** | Badge shown if seller has < `min_orders_for_stable_score` (S33) completed orders | Public (see A4.7) |

**On Seller Dashboard (private):**

| Element | Details |
|---------|---------|
| Dimension trends | Per-dimension score over time (30/90 day trend) |
| Lowest dimension alert | "Your Communication score is lowest — consider faster response times" |
| Rating response status | Which ratings have replies, which are pending within reply window |
| Comparison to category average | "Your Product Quality is above/below average for your product category" (anonymized, no specific competitors) |

### Rating Impact on Trust Score

| Signal | Trigger | Impact |
|--------|---------|--------|
| **ST-10** (A4.1) | Each rating submitted | Average of dimension scores feeds into respective trust categories. Weight **increases with volume** — 50 ratings carry more weight than 5 |
| **SP-3** (A4.1) | Rating with RD-5 ≥ 4 stars | Positive signal — seller gets score boost in Quality category |
| **Outlier dampening** | Single 1-star among 50 4-5 star ratings | Minimal impact — volume provides confidence. 1 bad rating shifts average negligibly |
| **Volume threshold** | Seller has < S33 completed orders | Trust score from ratings is **provisional** — trust engine uses wider confidence intervals (A4.7) |

> **Direction rule (B1.2):** Same as A4.1 — Trust Engine reads events, never writes state. Rating → Trust Engine → updates trust score (next `trust_daily` snapshot).

### Rating Fraud Detection (cross-ref AG-1 to AG-3)

| Check | When | Action |
|-------|------|--------|
| Same-org detection (AG-1) | At rating submission (RE-6) | **Blocked** — rating cannot be submitted |
| Unusual pattern detection (AG-3) | Background analysis | Same buyer-seller pair with >3 orders in 30 days AND all 5-star → flagged for admin review |
| Rapid-fire detection | At rating submission | Same buyer submitting >5 ratings in 1 hour → rate-limited. Queued, not blocked |
| Text similarity | Background analysis | Multiple ratings from different buyers with >80% text similarity → flagged for review (bot detection) |

### Rating Lifecycle Summary

```
Order reaches COMPLETED
    ↓
Rating window opens (S36 days)
    ↓
├─ Buyer submits rating (RD-1 to RD-5 + optional RD-6 + optional text)
│   ↓
│   Eligibility check (RE-1 to RE-6)
│   ↓
│   ├─ Pass → Rating published
│   │   ↓
│   │   Trust Engine reads → updates ST-10/SP-3
│   │   ↓
│   │   Seller reply window opens (S38 days)
│   │   ↓
│   │   ├─ Seller replies (optional)
│   │   └─ Reply window expires
│   │
│   └─ Fail → Rating rejected with reason (shown to buyer)
│
├─ Reminder at 50% of window
├─ Reminder at 80% of window
└─ Window expires → no rating for this order
```

### A4.2 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S36 | `rating_window_days` | 30 | Days after COMPLETED that buyer can submit rating |
| S37 | `rating_text_max_chars` | 500 | Maximum characters for text review (buyer and seller reply) |
| S38 | `seller_reply_window_days` | 30 | Days after rating submission that seller can reply |

> **S36-S38 continue the settings registry from S1-S35 (A0, A1, A2, A3, A4.1).** All Super Admin controlled.

---

## A4.3 Complaints vs Support ✅ DECIDED

### Core Principle (Complaints)
InduMarket separates **Support Issues** (general help) from **Complaints** (order-linked problems). Only complaints can affect trust scores — and only after verification (A4.4). This separation prevents trust manipulation via support ticket flooding and ensures the right admin team handles each type.

### The Two Channels

| Channel | What it is | Linked to order? | Trust impact? | Handled by |
|---------|-----------|-----------------|---------------|------------|
| **Support Issue** | General help — account, technical, product inquiries, feature requests | ❌ No `order_id` | **None** | Support Admin (A0) |
| **Complaint** | Formal report of a specific problem with a received order | ✅ Required `order_id` | **Yes** — only if VERIFIED (A4.4) | Trust/Moderation Admin (A0) |

> **Why separate teams?** Support Admin handles volume (password resets, how-to questions). Trust/Moderation Admin handles judgment (did the seller actually send defective goods?). Different skills, different training, different tools.

### Support Issues (No Trust Impact)

**What qualifies as a Support Issue:**

| Category | Examples |
|----------|---------|
| `ACCOUNT` | Login problems, profile updates, bank account verification questions |
| `TECHNICAL` | Platform bugs, error messages, performance issues |
| `PRODUCT_INQUIRY` | Pre-purchase questions about product specifications, availability |
| `BILLING` | Invoice questions, payment method inquiries |
| `GENERAL` | Feature requests, feedback, how-to questions |

**Support Issue lifecycle:**
```
OPEN → ASSIGNED → IN_PROGRESS → RESOLVED / CLOSED
```

- Anyone (buyer, seller, guest) can file a Support Issue
- No `order_id` required (optional — for context only, not for trust linking)
- Support Admin handles: view, assign, respond, escalate, close (B5.P)
- **Zero trust impact** — no signals generated, no scores affected
- Support Issues are **not** part of the Trust Engine. They exist in the Support system only

### Complaints (Trust-Affecting)

**What qualifies as a Complaint:**

A complaint is a **formal buyer report** that something went wrong with a specific order that they received (or were supposed to receive).

| Category | What it covers | Example |
|----------|---------------|---------|
| `QUALITY` | Products don't match specs, defective, damaged, wrong grade/material | "Steel sheets are Grade B, I ordered Grade A" |
| `ACCURACY` | Wrong quantities, missing items, wrong variants | "Ordered 500 units, received 420" |
| `DELIVERY` | Late delivery, damaged in transit, wrong address, partial shipment | "Package arrived damaged, no protective wrapping" |
| `COMMUNICATION` | Seller unresponsive after issue raised, misleading information pre-order | "Seller promised replacement 10 days ago, no response since" |
| `PAYMENT` | Seller falsely claims non-receipt of payment, unfair proof rejection | "I sent money, seller rejected my proof, bank statement proves transfer" |

> **PAYMENT complaint vs A2.5 escalation:** If an A2.5 payment escalation is already active for the same order, a new PAYMENT complaint is merged into the existing escalation rather than creating a parallel track. Admin resolves both under the A2.5 process.

### Who Can File a Complaint

| Actor | Can file complaint? | Conditions |
|-------|-------------------|------------|
| **Buyer** | ✅ Yes | Must be the `buyer_id` on the order. Order must be in eligible state |
| **Seller** | ❌ No formal complaint | Sellers report buyer issues via **Support Issue** (routed to Trust/Moderation if concerning). Buyer misbehavior is already captured by automated signals (BT-1 to BT-8 in A4.1) |
| **Admin** | ✅ Can file on buyer's behalf | When complaint comes via phone/email instead of platform. Admin links to `order_id` and `buyer_id` |

> **Why sellers can't file complaints:** The trust system is asymmetric by design. Seller problems with buyers (non-payment, cancellation) are captured by automated signals that are more reliable than subjective complaints. Allowing seller complaints against buyers creates retaliatory dynamics.

### Complaint Eligibility

| # | Requirement | Rationale |
|---|-------------|-----------|
| CE-1 | Order state must be **SHIPPED**, **DELIVERED**, or **COMPLETED** | Buyer must have (or expect to have) received goods. CANCELLED/REJECTED/EXPIRED = no goods, no complaint |
| CE-2 | Current time within `complaint_window_days` (S39) of COMPLETED timestamp | Window-limited to prevent indefinite complaints. Opens at SHIPPED (for delivery issues), full window starts at COMPLETED. For orders still in SHIPPED/DELIVERED (not yet COMPLETED), the complaint window is S39 days from SHIPPED as a fallback. If the order later reaches COMPLETED, the window resets to S39 days from COMPLETED |
| CE-3 | No existing **active** complaint for this order | One active complaint per order (see below) |
| CE-4 | Buyer is the `buyer_id` on the order | Same-person verification |

> **CE-1 for SHIPPED:** A buyer can file a `DELIVERY` complaint while order is still SHIPPED (e.g., "tracking says delivered but I didn't receive it"). This is the only category allowed before DELIVERED. All other categories require DELIVERED or COMPLETED.
>
> **Effective complaint filing period from SHIPPED:** With defaults, the maximum effective window can extend up to `auto_deliver_days` (S8=14) + `auto_complete_days` (S9=7) + `complaint_window_days` (S39=45) = 66 days from SHIPPED. The S39 window anchors to COMPLETED, not SHIPPED.

### One Complaint Per Order Rule

- **One active complaint** per order at any time
- If a previous complaint was REJECTED, VERIFIED, or CLOSED_INSUFFICIENT, buyer can file a **new** complaint (different issue discovered later) — as long as still within window (S39)
- Complaint can cover **multiple categories** (buyer selects primary + optional secondary)
- To add information to an existing complaint, buyer **appends** to the open complaint (adds evidence, adds notes) — does not create a new one
- Maximum total complaints per order across all time: `max_complaints_per_order` (S40, default: 3) — prevents indefinite complaint cycling

### Complaint Submission Requirements

When filing a complaint, buyer must provide:

| Field | Required? | Details |
|-------|-----------|---------|
| `order_id` | ✅ Required | Linked order |
| `primary_category` | ✅ Required | One of: QUALITY, ACCURACY, DELIVERY, COMMUNICATION, PAYMENT |
| `secondary_category` | Optional | Additional category if issue spans two areas |
| `description` | ✅ Required | Free text, 50–2000 characters. Must describe the specific problem |
| `evidence` | ✅ Required (at least 1) | Photos, screenshots, documents (PDF/JPG/PNG). Max `complaint_evidence_max_files` (S42, default: 10) files, max `complaint_evidence_max_size_mb` (S43, default: 5) MB each |
| `desired_resolution` | Optional | What buyer wants: replacement, compensation credit, seller warning |

> **Evidence is mandatory** because complaints can damage seller trust scores. Unsubstantiated complaints waste admin time and enable AG-4 abuse. Minimum one piece of evidence.

### Complaint Lifecycle

```
Buyer submits complaint (CE-1 to CE-4 pass)
    ↓
OPEN — Complaint created, auto-assigned to Trust/Moderation Admin queue
    ↓
UNDER_REVIEW — Admin picks up complaint
    ↓
(A4.4 Investigation — admin reviews evidence, contacts parties, verifies)
    ↓
┌─ VERIFIED — Problem confirmed. Trust impact applied (ST-11)
│   ↓
│   Resolution action recorded (see below)
│
├─ REJECTED — Problem not confirmed or fabricated
│   ↓
│   Rejection reason recorded. If pattern detected → AG-4 buyer penalty
│
└─ CLOSED_INSUFFICIENT — Not enough evidence to determine. No trust impact
    ↓
    Buyer can resubmit with better evidence (within window, within S40 limit)
```

### Complaint States

| State | Meaning | Who sets it |
|-------|---------|-------------|
| `OPEN` | Submitted, awaiting admin pickup | System (on submission) |
| `UNDER_REVIEW` | Admin is actively investigating | Trust/Moderation Admin |
| `VERIFIED` | Admin confirmed the problem is real | Trust/Moderation Admin (A4.4 process) |
| `REJECTED` | Admin determined problem is not valid or fabricated | Trust/Moderation Admin (A4.4 process) |
| `CLOSED_INSUFFICIENT` | Not enough evidence to decide either way | Trust/Moderation Admin |

> **Terminal states:** VERIFIED, REJECTED, CLOSED_INSUFFICIENT. No further state changes after terminal.

### Resolution Actions (after VERIFIED)

When a complaint is VERIFIED, the admin records what resolution was applied:

| Resolution | Description | When used |
|------------|-------------|-----------|
| `WARNING_ISSUED` | Admin creates a **LOW** violation (A4.5) on seller — which triggers the A4.6 suspension ladder (Level 1 WARNING if first violation). The violation is pre-populated from complaint context | First offense or minor issue |
| `SELLER_CONTACTED` | Admin contacted seller, seller agreed to fix (replacement, credit) | Seller cooperative |
| `VIOLATION_RECORDED` | Opens the A4.5 violation creation form pre-populated with complaint details (order, evidence, category). Admin selects violation type and severity, then confirms | Serious or repeated |
| `NO_ACTION_NEEDED` | Problem confirmed but already resolved by seller before admin acted | Seller self-corrected |

> **Resolution actions are separate from trust impact.** ST-11 fires on VERIFIED regardless of resolution type. The resolution determines operational next steps; the trust impact is automatic.

### Auto-Routing: Support Issue or Complaint?

| User action | System determines | Route |
|-------------|------------------|-------|
| User opens ticket **without** selecting an order | → Support Issue | Support Admin queue |
| User opens ticket and **selects an order** | → Check: is order in SHIPPED/DELIVERED/COMPLETED? | If yes → Complaint (Trust/Moderation). If no → Support Issue (Support Admin) |
| User selects order in CANCELLED/REJECTED/EXPIRED state | → Support Issue (not eligible for complaint) | Support Admin queue |
| Escalation from A1/A2 (auto-created) | → Support Issue with order context | Support Admin queue (admin may reclassify to complaint if warranted) |

> **A1/A2 escalations** (SLA breach, payment max attempts) are auto-created **Support Issues**, not complaints. They're internal operational tickets. If investigation reveals trust-affecting behavior, admin reclassifies or creates a separate complaint.

### Complaint vs Rating vs Dispute

| Mechanism | Purpose | Who initiates | Trust impact | Outcome |
|-----------|---------|--------------|-------------|---------|
| **Rating** (A4.2) | Buyer's subjective feedback on experience | Buyer | ST-10, SP-3 (proportional) | Public score |
| **Complaint** (A4.3) | Formal report of specific problem | Buyer (or admin on behalf) | ST-11 (HIGH) only if VERIFIED | Admin resolution |
| **Dispute** (A5 — future) | Formal disagreement requiring arbitration | Buyer or Seller (future) | ST-12 (HIGH) if seller loses | Binding resolution |

- A buyer can rate AND complain about the same order (different mechanisms, different purposes)
- A complaint may escalate to a dispute (if resolution requires arbitration between parties)
- A rating cannot be converted to a complaint (different data, different process)

### Notifications

| Event | To | Template |
|-------|-----|----------|
| Complaint filed | Seller | "A complaint has been filed on order #X (category: QUALITY). Our team will review and contact you if needed. No action required from you yet." |
| Complaint filed | Buyer | "Your complaint on order #X has been received. Reference: CMP-XXXX. Our team will review within [SLA] business days." |
| Complaint VERIFIED | Seller | "Complaint CMP-XXXX on order #X has been verified. Resolution: [resolution type]. This has been recorded. See your Trust dashboard for impact." |
| Complaint VERIFIED | Buyer | "Your complaint CMP-XXXX has been verified. Resolution: [resolution type]. Thank you for your report." |
| Complaint REJECTED | Buyer | "Your complaint CMP-XXXX could not be verified based on the evidence provided. Reason: [reason]. If you have additional evidence, you may file a new complaint within the complaint window." |
| Complaint REJECTED | Seller | No notification sent. Seller was notified at filing; rejected complaint has no impact on seller account |
| CLOSED_INSUFFICIENT | Buyer | "We could not reach a determination on complaint CMP-XXXX due to insufficient evidence. You may resubmit with additional evidence within the complaint window." |
| CLOSED_INSUFFICIENT | Seller | "Complaint CMP-XXXX on order #X has been closed — insufficient evidence to reach a determination. No impact on your account." |

### Integration with Trust Engine

| Event | Trust Engine Action |
|-------|-------------------|
| Complaint VERIFIED | Records **ST-11** on seller (HIGH severity). Updates seller Quality category score |
| Complaint REJECTED (3+ rejected from same buyer in 180 days) | Records **BT-8** (complaint abuse) on buyer. Updates buyer trust score |
| Complaint CLOSED_INSUFFICIENT | No trust impact on either party |
| Complaint filed (any state) | No immediate trust impact — only VERIFIED affects score |

> **Direction rule (B1.2):** Same as A4.1 — Trust Engine reads events, never writes state. Complaint VERIFIED → Trust Engine → records ST-11.

### A4.3 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S39 | `complaint_window_days` | 45 | Days after COMPLETED that buyer can file complaint. Longer than rating window (S36=30) because problems may surface later |
| S40 | `max_complaints_per_order` | 3 | Maximum total complaints (across all time) for a single order. Prevents infinite cycling |
| S41 | `complaint_review_sla_hours` | 48 | Target hours for admin to move complaint from OPEN to UNDER_REVIEW |
| S42 | `complaint_evidence_max_files` | 10 | Maximum evidence files per complaint |
| S43 | `complaint_evidence_max_size_mb` | 5 | Maximum file size per evidence attachment |
| S44 | `ag4_rejected_complaint_threshold` | 3 | Number of REJECTED complaints from same buyer in 180 days before AG-4 penalty triggers |

> **S39-S44 continue the settings registry from S1-S38.** All Super Admin controlled.

---

## A4.4 Verified Complaints Logic ✅ DECIDED

### Core Principle (Verification)
**Only VERIFIED complaints affect trust scores.** Filing a complaint alone does nothing to the seller's score — this prevents weaponization. The verification process is a **human-driven admin investigation** (no auto-verification in Phase X) with clear evidence standards, structured outcomes, and audit trails.

### Why Human Verification (not automated)

| Approach | Pros | Cons | Decision |
|----------|------|------|----------|
| **Auto-verify** (rules-based) | Fast, consistent, scalable | False positives damage sellers unfairly. B2B complaints are nuanced (material grade disputes, delivery condition assessments) | ❌ Not Phase X |
| **Human verify** (admin investigation) | Judgment for nuanced cases, evidence weighing, fairness | Slower, requires admin staffing | ✅ Phase X |
| **Hybrid** (auto-flag obvious, human for ambiguous) | Balance of speed and judgment | Requires training data to define "obvious" | Future phase |

> **B2B context matters:** In B2B industrial, complaints involve technical specifications (steel grade, pipe diameter, material certificates). Automated systems cannot reliably verify "Grade A vs Grade B" from photos alone. Human judgment is essential.

### Investigation Workflow

```
OPEN complaint arrives in Trust/Moderation Admin queue
    ↓
Admin claims complaint → UNDER_REVIEW
    ↓
Step 1: Review buyer's evidence
    - Photos, documents, description
    - Cross-check with order details (what was ordered vs what was described)
    ↓
Step 2: Contact seller (if needed)
    - Admin sends inquiry to seller: "Complaint received. Please respond within 48h with your evidence"
    - Seller can submit: delivery photos, shipment records, communication logs
    ↓
Step 3: Weigh evidence
    - Compare buyer evidence vs seller evidence
    - Check order history (is this a pattern? first-time issue?)
    - Check seller's complaint history (frequent complaints = pattern)
    ↓
Step 4: Decision
    ├─ VERIFIED — Evidence supports buyer's claim
    ├─ REJECTED — Evidence does not support claim, or claim is fabricated
    └─ CLOSED_INSUFFICIENT — Neither side provided enough evidence to decide
```

### Evidence Standards

Admin uses these guidelines to evaluate complaints:

| Evidence Type | Strong (supports VERIFIED) | Weak (insufficient alone) | Red flag (suggests fabrication) |
|--------------|---------------------------|--------------------------|-------------------------------|
| **Photos** | Clear photos of received goods showing defect/mismatch, with order label visible | Blurry, undated, no context | Stock photos, photos from internet, metadata inconsistencies |
| **Documents** | Material test certificates, delivery receipts, bank statements | Unsigned documents, unrelated paperwork | Doctored documents, wrong dates |
| **Communication** | Screenshots of seller promises (with timestamps), chat logs | Verbal claims without proof | Edited screenshots, out-of-context quotes |
| **Third-party** | Independent inspection report, courier damage report | Buyer's own assessment only | — |
| **Order history** | First complaint, clean buyer history | Buyer has 1-2 previous complaints (normal) | Buyer has multiple REJECTED complaints (AG-4 pattern) |

> **Standard of proof:** Admin must be **reasonably convinced** — not beyond reasonable doubt (this isn't a court), but more than "buyer says so." If evidence is ambiguous, CLOSED_INSUFFICIENT is the correct outcome, not REJECTED.

### Seller Response Process

When admin contacts seller during investigation:

| Step | Details |
|------|---------|
| **Notification** | "A complaint has been filed on order #X. Please provide your response and evidence within `seller_complaint_response_hours` (S45)" |
| **Response window** | S45 default: 48 hours. Seller can upload evidence, provide explanation |
| **No response** | If seller doesn't respond within window → admin proceeds with available evidence. Non-response is noted but is **NOT auto-VERIFIED** (seller may be on vacation, technical issue) |
| **Seller evidence** | Same evidence types as buyer — photos, documents, shipping records |
| **Seller explanation** | Free text response explaining their side |

> **Non-response is not guilt.** Admin must still evaluate buyer's evidence on its merits. However, a pattern of non-response to complaints (tracked across multiple complaints) is itself a negative signal for the seller's Responsiveness category.

### Decision Outcomes

**VERIFIED:**

| Aspect | Detail |
|--------|--------|
| **Meaning** | Admin confirms the buyer's complaint is valid — the problem exists as described |
| **Trust impact** | ST-11 recorded on seller (HIGH severity, A4.1). Feeds into seller's Quality category |
| **Resolution** | Admin selects resolution action (A4.3): WARNING_ISSUED, SELLER_CONTACTED, VIOLATION_RECORDED, or NO_ACTION_NEEDED |
| **Visibility** | Seller sees in Trust dashboard: "Verified complaint on order #X (category: QUALITY). Impact: -[points] on Quality score" |
| **Audit trail** | Full record: complaint ID, order ID, admin ID, evidence reviewed, decision reason, resolution action, timestamp |
| **Seller right** | Seller can appeal via Support Issue within 14 days (S46). Appeal goes to a **different** Trust/Moderation Admin (not the original reviewer) |

**REJECTED:**

| Aspect | Detail |
|--------|--------|
| **Meaning** | Admin determines complaint is not valid — problem doesn't exist or evidence doesn't support it |
| **Trust impact on seller** | None — seller's score is not affected |
| **Trust impact on buyer** | None for isolated incidents. If buyer accumulates ≥ S44 (default: 3) REJECTED complaints in 180 days → AG-4 penalty on buyer's trust score |
| **Rejection reasons** | Admin must select: `INSUFFICIENT_EVIDENCE`, `CONTRADICTED_BY_EVIDENCE`, `FABRICATED`, `MISUNDERSTANDING`, `ALREADY_RESOLVED` |
| **If FABRICATED** | Immediate AG-4 penalty (don't wait for threshold). Buyer trust penalty + admin may escalate to violation (A4.5) |
| **Visibility** | Buyer sees: "Complaint CMP-XXXX rejected. Reason: [reason]" |

**CLOSED_INSUFFICIENT:**

| Aspect | Detail |
|--------|--------|
| **Meaning** | Not enough evidence from either side to make a determination |
| **Trust impact** | None on either party |
| **Buyer action** | Can file new complaint with better evidence (within S39 window, within S40 limit) |
| **When used** | Ambiguous photos, he-said/she-said without documentation, partial evidence from both sides |

### Complaint Severity Amplifiers

Not all VERIFIED complaints carry the same weight. Admin tags the severity:

| Severity Tag | When applied | Trust impact multiplier |
|-------------|-------------|----------------------|
| `MINOR` | Problem exists but low impact (e.g., packaging scratched, minor quantity discrepancy <5%) | 0.5× base ST-11 impact |
| `STANDARD` | Default — problem is real and significant (e.g., wrong grade, 10%+ quantity shortage) | 1× base ST-11 impact |
| `SEVERE` | Major problem with evidence of negligence or deception (e.g., knowingly shipped defective goods, fake material certificates) | 2× base ST-11 impact |

> **Why severity tags?** A complaint about slightly scuffed packaging shouldn't have the same trust impact as a complaint about fraudulent material certificates. Admin judgment sets proportional impact.
>
> **Complaint severity → Violation severity mapping:** When a VERIFIED complaint leads to a violation (A4.5), the complaint severity tag serves as a recommendation: MINOR → LOW, STANDARD → MEDIUM or HIGH, SEVERE → HIGH or SEVERE. Admin may override based on context. The tag and the violation severity are separate fields — the tag amplifies ST-11 trust impact, while the violation severity determines suspension ladder progression (A4.6).

### Pattern Detection (Cross-Complaint Analysis)

The Trust Engine analyzes complaint patterns beyond individual cases:

| Pattern | Detection | Action |
|---------|-----------|--------|
| **Serial complaints against same seller** | ≥3 VERIFIED complaints from different buyers in 90 days | Admin alert: "Seller X has pattern of verified complaints. Review for potential violation (A4.5)" |
| **Serial complainer** | Same buyer filing complaints against ≥3 different sellers in 90 days, with high REJECTED rate | AG-4 evaluation. Possible complaint abuse |
| **Category concentration** | Seller has ≥5 VERIFIED complaints in same category (e.g., all ACCURACY) in 180 days | Targeted intervention: admin contacts seller about specific systematic issue |
| **Post-rating complaint** | Buyer files complaint immediately after giving low rating | Not suspicious by itself (complaint may be valid), but flagged for admin awareness |

### Complaint Impact on Trust Score (detailed)

The trust score impact formula for a VERIFIED complaint:

```
impact = base_complaint_impact_points × severity_multiplier × recency_weight

Where:
- base_complaint_impact_points: S47 (default: -5 points on Quality category)
- severity_multiplier: MINOR=0.5, STANDARD=1.0, SEVERE=2.0
- recency_weight: 100% within window, 25% during decay period (A4.1 decay rule)
```

> **Example:** Ahmed's factory gets a VERIFIED STANDARD complaint. Impact = -5 × 1.0 = -5 on Quality category. ST-11 is a HIGH severity signal, so it uses the 180-day window (per A4.1 signal-to-window mapping). After 180 days, this decays to -1.25 contribution, then fully expires after another 180 days.

### Appeal Process

| Step | Details |
|------|---------|
| **Who can appeal** | Seller (against VERIFIED decisions) or Buyer (against REJECTED decisions) |
| **Window** | Within `complaint_appeal_days` (S46, default: 14) of decision |
| **How** | File Support Issue referencing complaint ID + new evidence or reasoning |
| **Review** | Assigned to a **different** Trust/Moderation Admin (not original reviewer) |
| **Possible outcomes** | Original decision upheld OR overturned (VERIFIED↔REJECTED). CLOSED_INSUFFICIENT cannot be appealed (buyer can just resubmit) |
| **If overturned** | Trust Engine recalculates: removes ST-11 if VERIFIED→REJECTED, adds ST-11 if REJECTED→VERIFIED |
| **Limit** | One appeal per complaint. Appeal decision is final |

### Audit Trail Requirements (B3)

Every complaint decision must record:

| Field | Purpose |
|-------|---------|
| `complaint_id` | Unique reference |
| `order_id` | Linked order |
| `admin_id` | Which admin made the decision |
| `decision` | VERIFIED / REJECTED / CLOSED_INSUFFICIENT |
| `severity_tag` | MINOR / STANDARD / SEVERE (for VERIFIED only) |
| `rejection_reason` | Reason code (for REJECTED only) |
| `resolution_action` | What was done (for VERIFIED only) |
| `evidence_reviewed` | List of evidence IDs evaluated |
| `admin_notes` | Free text — admin's reasoning (internal, not shown to parties) |
| `decision_timestamp` | When decision was made |
| `time_to_pickup_hours` | OPEN → UNDER_REVIEW (for SLA tracking against S41 pickup target) |
| `time_to_decision_hours` | OPEN → decision (total resolution time — separate metric from S41 pickup SLA) |

> **B3 requirement:** "Trust calculation trace" — audit system must be able to reconstruct why any seller's Quality score is what it is, including which complaints were verified and their severity tags.

### A4.4 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S45 | `seller_complaint_response_hours` | 48 | Hours seller has to respond to admin inquiry during complaint investigation |
| S46 | `complaint_appeal_days` | 14 | Days after decision that seller or buyer can file appeal |
| S47 | `base_complaint_impact_points` | 5 | Base trust score point deduction for a VERIFIED STANDARD complaint on Quality category |

> **S45-S47 continue the settings registry from S1-S44.** All Super Admin controlled.

---

## A4.5 Violations Model ✅ DECIDED

### Core Principle (Violations)
Violations are **formal records of rule-breaking behavior** that exist independently from trust signals and complaints. While trust signals (A4.1) automatically adjust scores, violations are **admin-created records** that feed into the progressive suspension system (A4.6). Think of it this way: trust signals are the thermometer (measuring temperature), violations are the diagnosis (this is a fever), and suspension is the treatment.

### Violation vs Signal vs Complaint

| Concept | Created by | Purpose | Example |
|---------|-----------|---------|---------|
| **Trust Signal** (A4.1) | System (automatic) | Adjusts trust score continuously | ST-3: seller cancelled after APPROVED |
| **Complaint** (A4.3/A4.4) | Buyer (verified by admin) | Reports specific order problem | "Goods were defective" → VERIFIED |
| **Violation** | Admin (manual creation) | Formal record of rule-breaking for suspension ladder | V-FRAUD: seller shipped fake material |

> **Why separate?** A trust signal adjusts score but doesn't by itself trigger suspension. A complaint may or may not lead to a violation. A violation is the formal administrative record that says "this user broke platform rules" and advances them on the suspension ladder (A4.6).

### Violation Types

**Seller Violations:**

| Code | Type | Severity | How it's detected | Example |
|------|------|----------|-------------------|---------|
| V-S1 | **SLA Persistent Breach** | MEDIUM | S6 escalation threshold — 3+ SLA strikes in 30 days (A1.11) | Seller consistently takes 5 days to respond when SLA is 24h |
| V-S2 | **Auto-Approval Dishonesty** | HIGH | Admin review triggered by ST-1 pattern (>2 auto-approved rejections in 90 days) | Seller configures auto-approve then rejects orders after buyer commits |
| V-S3 | **Payment Verification Fraud** | SEVERE | Admin confirms via T-30a (A2.5) — seller rejected valid payment proof | Seller rejects proof to force cancellation, hoping buyer re-orders at higher price |
| V-S4 | **Product Misrepresentation** | HIGH | VERIFIED complaint (A4.4) with SEVERE tag + admin escalation | Seller lists "Grade A Steel" but ships Grade B |
| V-S5 | **Repeated Complaint Pattern** | MEDIUM | Pattern detection (A4.4) — 3+ VERIFIED complaints in 90 days from different buyers | Systematic quality or accuracy problems |
| V-S6 | **Prohibited Content** | HIGH | Product listing or communication contains prohibited material (A0 content rules) | Counterfeit goods, misleading certifications |
| V-S7 | **Anti-Gaming Violation** | SEVERE | AG-1 to AG-6 (A4.1) detected and confirmed by admin | Self-rating, wash trading, rating bombing |
| V-S8 | **Fulfillment Abandonment** | HIGH | Order passes fulfillment_days (T9) + admin confirms seller is unresponsive | Seller took payment, never shipped, won't respond |
| V-S9 | **Terms of Service Violation** | Varies | Admin determination based on platform ToS. Includes: failure to comply with admin-ordered refund (A2.5 force refund) | Anything not covered by V-S1 to V-S8 |

**Buyer Violations:**

| Code | Type | Severity | How it's detected | Example |
|------|------|----------|-------------------|---------|
| V-B1 | **Serial Non-Payment** | HIGH | S16 hard threshold breach (A1.9) — buyer blocked from checkout | Buyer places orders with no intention to pay, across multiple sellers |
| V-B2 | **Complaint Abuse** | MEDIUM | AG-4 trigger — ≥ S44 REJECTED complaints in 180 days | Buyer files false complaints to damage seller scores |
| V-B3 | **Payment Fraud** | SEVERE | Admin determination from T-30 investigation — buyer submitted fabricated payment proof | Doctored bank transfer screenshots |
| V-B4 | **Rating Manipulation** | HIGH | AG-1 to AG-3 confirmed by admin | Buyer creates accounts to rate-bomb sellers |
| V-B5 | **Terms of Service Violation** | Varies | Admin determination based on platform ToS | Anything not covered by V-B1 to V-B4 |

### Violation Severity Levels

| Level | Meaning | Suspension impact (A4.6) | Example violations |
|-------|---------|--------------------------|-------------------|
| **LOW** | Minor rule infraction, first offense | Formal warning only | WARNING_ISSUED resolution (A4.3) creates a LOW violation linked to the complaint |
| **MEDIUM** | Significant rule infraction or pattern of minor ones | Warning → Soft Block (if repeated) | V-S1, V-S5, V-B2 |
| **HIGH** | Serious rule violation demonstrating negligence or bad faith | Soft Block → Temp Suspension (if repeated) | V-S2, V-S4, V-S6, V-S8, V-B1, V-B4 |
| **SEVERE** | Fraud, deception, or intentional harm | Temp Suspension → Permanent (fast track) | V-S3, V-S7, V-B3 |

> **V-S9 and V-B5 (Terms of Service Violation):** These have "Varies" severity — admin assigns severity at creation time. They could appear in **any** severity row (LOW, MEDIUM, HIGH, or SEVERE) depending on the specific ToS breach. Not shown in a fixed row above because the severity is not predetermined.

### Violation Creation Process

Violations are **never auto-created**. They always require admin action:

| Step | Detail |
|------|--------|
| 1. **Trigger** | Admin identifies rule-breaking via: escalation queue, complaint investigation (A4.4), pattern detection alert, user report |
| 2. **Review** | Admin reviews evidence, history, and context |
| 3. **Create violation** | Admin creates violation record: type (V-S1 to V-S9 or V-B1 to V-B5), severity, evidence links, description |
| 4. **Notify user** | System notifies the violating user (see notifications below) |
| 5. **Suspension check** | System checks if violation triggers next step on suspension ladder (A4.6) |

> **Why not auto-create?** False positives in violations are much more damaging than in trust signals. A trust signal adjusts a score by a few points; a violation can lead to suspension. Human review is mandatory.

### Violation Aggregation Windows

Violations are aggregated within time windows for suspension ladder evaluation:

| Window | Purpose | What counts |
|--------|---------|------------|
| **30 days** | Active pattern detection | How many violations in the last 30 days? |
| **90 days** | Medium-term pattern | Repeated behavior across 3 months |
| **180 days** | Long-term record | Full context for suspension decisions |
| **Lifetime** | Permanent record | Total violation count — never expires. Used for permanent suspension decisions |

> **Violations do NOT decay.** Unlike trust signals (which decay at 25% after their window), violations are permanent records. A violation from 2 years ago still exists in the record. However, only violations within the **active window** count toward suspension ladder progression (A4.6). Old violations provide **context** but don't auto-advance the ladder.

### Violation Record Fields

| Field | Type | Description |
|-------|------|-------------|
| `violation_id` | UUID | Unique identifier |
| `user_id` | FK | Violating user (buyer or seller) |
| `user_type` | enum | `SELLER` or `BUYER` |
| `violation_type` | enum | V-S1 to V-S9 or V-B1 to V-B5 |
| `severity` | enum | LOW / MEDIUM / HIGH / SEVERE |
| `related_order_id` | FK (nullable) | Linked order, if applicable |
| `related_complaint_id` | FK (nullable) | Linked complaint, if applicable |
| `evidence_ids` | array | Links to evidence files |
| `admin_id` | FK | Admin who created the violation |
| `admin_description` | text | Admin's explanation of what happened and why it's a violation |
| `user_visible_reason` | text | What the user sees (may be less detailed than admin description) |
| `created_at` | timestamp | When violation was created |
| `suspension_action_taken` | enum (nullable) | What suspension step resulted (A4.6), if any |

### From Signal/Complaint to Violation (when does admin create a violation?)

Not every trust signal or complaint leads to a violation. Admin creates a violation when:

| Source | Auto-violation? | Admin creates violation when... |
|--------|----------------|-------------------------------|
| Trust signal (ST-1 to ST-15) | ❌ No | Signal shows **pattern** (e.g., ST-1 happened 3 times in 90 days = V-S2, ST-13 repeated 5+ times in 90 days = V-S1 pattern, ST-14 repeated = admin already involved, potential V-S8) |
| VERIFIED complaint with `VIOLATION_RECORDED` resolution (A4.3) | ❌ No (admin initiated) | Resolution action opens violation creation form pre-populated with complaint details. Admin completes type, severity, and confirms |
| VERIFIED complaint with `WARNING_ISSUED` resolution (A4.3) | ❌ No (admin initiated) | Resolution action **creates** a LOW violation linked to the complaint — the admin's selection of WARNING_ISSUED is itself the deliberate admin action that satisfies the "never auto-created" rule. Feeds into A4.6 suspension ladder |
| VERIFIED complaint (other resolutions) | ❌ No | Only if admin separately decides the complaint reveals rule-breaking beyond the resolution already applied |
| A1.11 escalation (S6 threshold) | ❌ No | Admin reviews escalation and confirms systematic SLA violation (→ V-S1) |
| A2.5 escalation (max payment attempts) | ❌ No | Admin determines fraud or bad faith (→ V-S3 or V-B3) |
| AG-1 to AG-6 detection | ❌ No | Admin confirms gaming attempt (→ V-S7 or V-B4) |
| User report (via Support Issue) | ❌ No | Admin investigates and confirms rule violation |

> **Key point:** Violations require **admin judgment + evidence**. The system provides alerts and data; humans make the call.

### Notifications

| Event | To | Template |
|-------|-----|----------|
| Violation created | Violating user | "A violation has been recorded on your account. Type: [violation type]. Reason: [user_visible_reason]. This may affect your account status. See your Trust dashboard for details." |
| Violation created (with suspension) | Violating user | "A violation has been recorded and your account status has changed to [new status]. Type: [violation type]. Reason: [user_visible_reason]. See A4.6 for appeal process." |
| Violation created | Admin log | Full audit record (all fields above) |

### A4.5 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S48 | `violation_active_window_days` | 180 | Days within which violations count toward suspension ladder progression (A4.6). Older violations are context only |

> **S48 continues the settings registry from S1-S47.** All Super Admin controlled.

---

## A4.6 Progressive Suspension Rules ✅ DECIDED

### Core Principle (Suspension)
Suspension is **progressive, explainable, and never financial**. The platform does not fine users — it restricts privileges. Each step on the ladder is clearly communicated with the reason, the path to recovery, and what's at stake next. The goal is **behavioral correction**, not punishment.

### No Fines Policy
Per project agreement: **InduMarket does not impose monetary fines or penalties on users.** All enforcement is through:
- Trust score reduction (automatic via signals)
- Privilege restriction (via Policy Layer)
- Account status changes (this section)
- Ultimately: removal from platform

> **Why no fines:** In Phase X (off-platform bank transfers), the platform has no mechanism to deduct money. Even in future phases, fines create legal complexity, regional regulatory issues, and user hostility disproportionate to their deterrent effect. Restricting access is sufficient.

### Suspension Ladder

The ladder has **4 levels**. Users progress upward through violations (A4.5). Each level has clear entry criteria, effects, and recovery path.

```
Level 0: ACTIVE (normal)
    ↓ (violation triggers)
Level 1: WARNING
    ↓ (more violations within window)
Level 2: SOFT_BLOCK
    ↓ (more violations within window)
Level 3: TEMP_SUSPENDED
    ↓ (more violations OR SEVERE violation)
Level 4: PERMANENTLY_SUSPENDED
```

### Level Details

#### Level 0: ACTIVE (normal)
| Aspect | Detail |
|--------|--------|
| **Status** | Normal account, full platform access |
| **How to be here** | Default state. Also: recovered from Level 1/2/3 |
| **Badge** | None (or "Good Standing" if trust score > threshold) |

---

#### Level 1: WARNING

| Aspect | Detail |
|--------|--------|
| **Trigger** | First LOW, MEDIUM, or HIGH violation within S48 active window. Note: LOW violations (from WARNING_ISSUED resolution, A4.3) do enter the ladder at this level. Score-based tightening (A4.1 "Low Trust" badge) is a **separate mechanism** — it does NOT enter the suspension ladder |
| **Effect on Sellers** | "WARNING" status on account. Warning notification. No operational restrictions yet. Distinct from A4.1 "Low Trust" cosmetic badge |
| **Effect on Buyers** | Warning notification. Seller sees "Buyer has active warning" when reviewing orders from this buyer |
| **Duration** | Warning stays for `warning_duration_days` (S49, default: 90 days) unless escalated |
| **Recovery** | Warning auto-expires after S49 days **if no new violations within that period**. Account returns to ACTIVE. Warning badge removed |
| **Escalation** | New violation while WARNING active → advance to Level 2 (SOFT_BLOCK) |

---

#### Level 2: SOFT_BLOCK

| Aspect | Detail |
|--------|--------|
| **Trigger** | Violation while at WARNING level. OR first SEVERE violation (skips WARNING). OR 2+ HIGH violations within S48 window |
| **Effect on Sellers** | Cannot create new product listings. Existing listings remain visible but marked "Seller under review." Active orders continue normally (buyer shouldn't suffer). Cannot accept new orders |
| **Effect on Buyers** | Cannot place new orders (checkout blocked). Active orders continue (seller shouldn't suffer). Cannot start new negotiations |
| **Duration** | `soft_block_duration_days` (S50, default: 30 days). Admin can extend or shorten |
| **Recovery** | After S50 days, if admin reviews and approves: return to WARNING level (not directly to ACTIVE). Auto-recovery is **not** allowed — admin must explicitly approve lift. S49 timer resets from the date of downgrade to WARNING |
| **Escalation** | New violation while SOFT_BLOCK active → advance to Level 3 (TEMP_SUSPENDED) |

> **Why existing orders continue:** Punishing the other party (buyer or seller) for someone else's violation is unfair. If a seller is soft-blocked, their existing orders should still be fulfilled. If they abandon those orders, that's a new violation (V-S8).

---

#### Level 3: TEMP_SUSPENDED

| Aspect | Detail |
|--------|--------|
| **Trigger** | Violation while at SOFT_BLOCK level. OR SEVERE violation while at WARNING. OR 2+ SEVERE violations in S48 window at any level |
| **Effect on Sellers** | Account suspended. All product listings hidden from marketplace. Cannot log in to seller dashboard. Active orders: admin manually reviews each — either transfers to another seller or cancels with buyer notification |
| **Effect on Buyers** | Account suspended. Cannot log in. Active orders: admin contacts sellers to inform them. Pending payments: admin manages refund/resolution |
| **Duration** | `temp_suspension_days` (S51, default: 90 days). Admin sets specific duration at creation |
| **Recovery** | After suspension period: admin conducts **reinstatement review**. Seller may need to submit corrective action plan. Admin can approve return to WARNING (S49 timer resets from downgrade date) or deny (extend suspension or escalate to permanent) |
| **Escalation** | Admin determines pattern is incorrigible → Level 4 (PERMANENTLY_SUSPENDED) |

---

#### Level 4: PERMANENTLY_SUSPENDED

| Aspect | Detail |
|--------|--------|
| **Trigger** | Admin decision after TEMP_SUSPENDED review. OR egregious single act (e.g., confirmed fraud: V-S3 + V-S7 combined). Requires **Super Admin approval** (not just Trust/Moderation Admin) |
| **Effect** | Account permanently deactivated. All listings removed. Profile shows "This seller is no longer active on InduMarket." Order history preserved for audit (B3) but not accessible to user |
| **Recovery** | **No automatic recovery.** User can submit formal appeal to Super Admin after 12 months (S52). Appeal reviewed by Super Admin only. Reinstatement is rare and requires demonstrated change |
| **Active orders at suspension** | Admin handles each case: cancel with notifications, transfer if possible, coordinate with affected parties |

### Suspension Ladder Summary Table

| Level | Status | Operational Impact | Duration | Recovery | Requires |
|-------|--------|-------------------|----------|----------|----------|
| 0 | ACTIVE | None | — | — | — |
| 1 | WARNING | Badge only (sellers) / notification only (buyers) | S49 (90d) | Auto if clean | Violation trigger |
| 2 | SOFT_BLOCK | No new activity, existing continues | S50 (30d) | Admin approval | Violation while WARNING |
| 3 | TEMP_SUSPENDED | Account suspended, admin handles orders | S51 (90d) | Admin reinstatement review | Violation while SOFT_BLOCK |
| 4 | PERMANENTLY_SUSPENDED | Account deactivated | Permanent | Super Admin appeal after 12mo | Super Admin approval |

### Fast-Track Rules (skipping levels)

Not all violations follow the ladder sequentially. Some are severe enough to skip levels:

| Scenario | Starting Level | Jumps to | Rationale |
|----------|---------------|----------|-----------|
| First SEVERE violation | ACTIVE (Level 0) | SOFT_BLOCK (Level 2) | Fraud/deception warrants immediate restriction, not just warning |
| SEVERE violation while WARNING | WARNING (Level 1) | TEMP_SUSPENDED (Level 3) | Already warned + severe = immediate suspension |
| 2+ SEVERE violations in S48 window | Any | TEMP_SUSPENDED (Level 3) | Multiple severe violations = pattern of serious abuse |
| Egregious single act (Super Admin decision) | Any | PERMANENTLY_SUSPENDED (Level 4) | Confirmed fraud + anti-gaming violation combined |

### Impact on Active Orders During Suspension

This is critical — suspension shouldn't orphan active orders:

**When Seller is Suspended (Level 3 or 4):**

| Order State | Admin Action |
|-------------|-------------|
| SUBMITTED / UNDER_REVIEW | Cancel with reason `SELLER_SUSPENDED`. Notify buyer (A1.11 suspension notification) |
| APPROVED / AWAITING_PAYMENT | Cancel with reason `SELLER_SUSPENDED`. Notify buyer: "DO NOT TRANSFER MONEY" (A2, N9) |
| PAYMENT_SUBMITTED / PAYMENT_CONFIRMED | Admin reviews case-by-case. If buyer already paid → admin facilitates resolution (direct contact, potential chargeback assistance in future phase). Buyer notification: "Your payment is under admin review" (A2, N10) |
| SHIPPED | Allow to continue to DELIVERED/COMPLETED. Monitor for issues |
| DELIVERED | Allow to continue to COMPLETED. Buyer can still rate and complain |

> **Detailed per-state handling:** For detailed per-state handling including specific notification text, see A1.11 Seller Suspension section. This table is a summary. A1.11 provides additional nuances (e.g., AWAITING_PAYMENT adds "DO NOT TRANSFER MONEY" warning).

**When Buyer is Suspended (Level 3 or 4):**

| Order State | Admin Action |
|-------------|-------------|
| DRAFT / SUBMITTED | Cancel with reason `BUYER_SUSPENDED`. Notify seller: stock released |
| APPROVED / AWAITING_PAYMENT | Cancel. Notify seller: stock released. If buyer hadn't paid yet → clean cancellation |
| PAYMENT_SUBMITTED / PAYMENT_CONFIRMED | Admin reviews. If payment confirmed → allow fulfillment to proceed (seller shouldn't lose the sale). If payment pending → admin decides |
| SHIPPED / DELIVERED | Allow to complete. Seller shouldn't suffer for buyer's suspension |

> **Detailed per-state handling:** For complete per-state handling including all pre-payment states (UNDER_REVIEW, AWAITING_BUYER_DECISION), see A1.11 Buyer Suspension section. This table groups states for brevity — A1.11 lists each state individually.

### Explainability Requirement (B3.3)

Every suspension action must be explainable to the user:

| What the user sees | Example |
|-------------------|---------|
| **Current status** | "Your account status: SOFT_BLOCK" |
| **Why** | "Violation V-S5 recorded on [date]: Repeated verified complaints (3 in 90 days)" |
| **What's restricted** | "You cannot create new listings or accept new orders" |
| **How to recover** | "Restriction ends on [date]. An admin will review your account. To improve your standing: address the quality issues reported in complaints CMP-XXX, CMP-YYY, CMP-ZZZ" |
| **What's next if another violation** | "A further violation will result in temporary account suspension" |

### Notifications

| Event | To | Template |
|-------|-----|----------|
| WARNING issued | User | "Your account has received a warning. Reason: [violation type]. Warning expires on [date] if no further violations. See your Trust dashboard for details and how to improve." |
| SOFT_BLOCK applied | User | "Your account has been restricted. Reason: [violation type]. You cannot [create listings / place orders] until [date]. Existing orders are not affected. Admin will review your account for reinstatement." |
| TEMP_SUSPENDED | User | "Your account has been temporarily suspended for [duration]. Reason: [violation type]. You cannot access your account during this period. Our team will handle any active orders. You may appeal by contacting support." |
| PERMANENTLY_SUSPENDED | User | "Your account has been permanently suspended. Reason: [violation type]. You may submit a formal appeal after 12 months by contacting [email]." |
| Suspension lifted | User | "Your account restriction has been lifted. Current status: [new level]. Please review your Trust dashboard for recommendations." |

### A4.6 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S49 | `warning_duration_days` | 90 | Days that WARNING status lasts before auto-expiry (if clean) |
| S50 | `soft_block_duration_days` | 30 | Days of SOFT_BLOCK before admin review eligibility |
| S51 | `temp_suspension_days` | 90 | Default duration for TEMP_SUSPENDED (admin can override per case) |
| S52 | `permanent_appeal_months` | 12 | Months after permanent suspension before user can submit appeal |

> **S49-S52 continue the settings registry from S1-S48.** All Super Admin controlled.

---

## A4.7 New Seller Fairness Rules ✅ DECIDED

### Core Principle (New Seller Fairness)
New sellers start with **no history** — zero ratings, zero signals, zero violations. The trust system must not punish them for being new (which creates a "cold start" problem where no buyer ever orders from them because they have no score, and they never get a score because no one orders). This section defines fairness rules that protect new sellers while being transparent to buyers.

### The Cold Start Problem

```
New seller joins → No trust score → No ratings → Buyers avoid "unknown" seller
    → No orders → No data to build trust score → Stuck forever
```

**Solution:** A combination of protective measures during an "Under Evaluation" period that gives new sellers a fair chance to earn their score.

### "Under Evaluation" Period

| Aspect | Rule |
|--------|------|
| **When it starts** | When seller's first product is approved and listed |
| **When it ends** | When seller reaches `min_orders_for_stable_score` (S33, default: 5) **COMPLETED** orders |
| **What buyers see** | "Under Evaluation" badge on seller profile instead of a numeric trust score |
| **Duration limit** | No time limit — purely order-based. A seller who takes 6 months to get 5 orders is still "Under Evaluation" until order 5 completes |

### What "Under Evaluation" Means

**For the Seller:**

| Area | During "Under Evaluation" | After evaluation (stable) |
|------|--------------------------|--------------------------|
| **Trust score** | Score is calculated internally but **not displayed publicly**. Seller sees it on their own dashboard with a note: "Provisional — based on [N] orders" | Score displayed publicly |
| **Ratings** | Ratings are collected and visible on profile (with "Under Evaluation" context) | Ratings shown normally |
| **Badge** | "Under Evaluation" badge on profile and in search results | Badge removed. Score displayed |
| **Tightening rules** | Score-based tightening (A4.1) does **NOT** apply during evaluation period. Exception: violations always apply | Full tightening rules apply |
| **Violation/suspension** | Fully applies from day 1. New seller is not protected from rule-breaking consequences | Normal |

**For the Buyer:**

| What buyers see | Meaning |
|----------------|---------|
| "Under Evaluation" badge | This seller is new and doesn't have enough order history for a reliable trust score |
| Ratings (if any) | Any ratings from the seller's first orders are visible — buyer can read them |
| No numeric score | Instead of "4.2/5", buyer sees "Under Evaluation (2 orders completed)" |

### Search Ranking Protection

New sellers should not be buried at the bottom of search results just because they have no score:

| Rule | Detail |
|------|--------|
| **Default ranking position** | "Under Evaluation" sellers are placed in the **middle band** of search results — not at top (unearned), not at bottom (unfair). Exact position within middle band is randomized |
| **New seller boost** | For the first `new_seller_boost_days` (S53, default: 30 days) after first product listing, new sellers get a **small ranking boost** (equivalent to a score of `new_seller_default_score`, S54). This ensures visibility during the critical first month |
| **Boost decay** | After S53 days, the boost decays linearly over another S53 period (30 days). By day 60, boost is zero. Seller must have earned real orders by then |
| **If still no orders** | Seller with zero orders after 2× S53 days = no boost, ranked purely on product attributes (price, relevance). Not penalized, but not boosted |

> **Why a boost?** Without any visibility, new sellers get zero orders, which means zero trust data. A time-limited boost creates a window of opportunity. The boost is modest — it doesn't place new sellers above established sellers with good scores, just ensures they're not invisible.

### Trust Score Calculation During Evaluation

| Aspect | Rule |
|--------|------|
| **Score calculation** | Normal formula applies from order 1. Every signal, every rating is processed |
| **Confidence interval** | With few data points, the score has a **wide confidence interval**. System internally tracks confidence: `score ± margin`. Margin decreases as orders increase |
| **Display** | Internal only during evaluation. Buyer sees "Under Evaluation (N orders)" |
| **When score stabilizes** | At S33 orders (default: 5), margin is small enough to display confidently. Badge removed, score published |
| **If first 5 orders are all bad** | Score will be low when published. Evaluation period protects from premature display, not from legitimate poor performance |

### New Buyer Fairness

New buyers have a simpler cold-start situation:

| Aspect | Rule |
|--------|------|
| **New buyer trust score** | Starts at a **neutral default** (not zero, not maximum). Default: `new_buyer_default_score` (S55, default: 70/100) |
| **Visible to sellers** | Sellers see "New Buyer (no history)" instead of a numeric score during first `min_orders_for_buyer_stable_score` (S56, default: 5) orders |
| **Tightening rules** | Non-payer counter (S15-S17) applies from order 1. No protection for payment abuse |
| **Why simpler** | Buyer scores are seller-visible only (not public). The stakes of a missing buyer score are lower — seller simply sees "New Buyer" and can decide whether to accept the order |

> **Buyer classification tiers (A2.1):** A2.1 defines three buyer tiers: New, Regular, Trusted. The mapping from trust score to tier is: New = first S56 orders (Under Evaluation), Regular = score 40–79 (post-evaluation), Trusted = score 80+. These thresholds are deferred to a future configuration setting — for Phase X, the label is derived from the new buyer badge (S56) and score thresholds will be defined when buyer classification affects operational behavior.

### Edge Cases

| Scenario | Rule |
|----------|------|
| Seller completes 5 orders but all from same buyer | ✅ Counts. Orders are real. AG-3 (wash trading) detection handles abuse separately |
| Seller completes 5 orders but 3 were cancelled after APPROVED | Only COMPLETED orders count toward S33. Cancelled orders don't count |
| Seller gets a SEVERE violation during evaluation | Violation and suspension apply normally. "Under Evaluation" doesn't protect from consequences |
| Existing seller creates new account (fresh start attempt) | Same-organization detection (AG-1 pattern). Admin review. If confirmed → new account suspended, old account's history stands |
| Seller has S33 orders but zero ratings | Score based on signals only (completion rate, SLA compliance, etc.). Score published. No ratings dimension yet — displayed as "No ratings yet" |

### A4.7 Settings (Super Admin)

| # | Setting | Default | Description |
|---|---------|---------|-------------|
| S53 | `new_seller_boost_days` | 30 | Days of ranking boost for new sellers after first listing |
| S54 | `new_seller_default_score` | 65 | Default internal score assigned to "Under Evaluation" sellers for ranking purposes |
| S55 | `new_buyer_default_score` | 70 | Default trust score for new buyers (neutral starting point, 0–100 scale) |
| S56 | `min_orders_for_buyer_stable_score` | 5 | Minimum completed orders before buyer score is considered stable and shown as numeric to sellers. Independent from S33 (seller evaluation) to allow separate tuning |

> **S53-S56 continue the settings registry from S1-S52.** All Super Admin controlled.
>
> **Note:** S33 (`min_orders_for_stable_score`, default: 5) was defined in A4.1 and governs when the **seller** evaluation period ends. S56 is the buyer equivalent, allowing independent tuning.

---

## A4.G Known Gaps Tracker

Gap audit performed. 20 HIGH priority gaps identified and resolved. MEDIUM/LOW gaps pending.

### HIGH Priority — Resolved

| # | GAP ID | Category | Description | Resolution | File(s) Changed |
|---|--------|----------|-------------|------------|-----------------|
| 1 | GAP-A4-67 | A4 Internal | S30 triggered both "Warning" badge (A4.1 tightening) AND formal WARNING (A4.6 suspension) — contradictory recovery rules | Renamed badge to "Low Trust", separated tightening (score-based, auto-reversible) from suspension (violation-based, admin-managed). Added "Tightening ≠ Suspension" note | trust-engine.md A4.1, A4.6 |
| 2 | GAP-A4-77 | A4 Internal | A4.6 Level 1 WARNING was triggered by S30 score threshold — conflated with A4.1 tightening | Removed S30 trigger from A4.6 Level 1. WARNING now purely violation-driven | trust-engine.md A4.6 |
| 3 | GAP-A4-82 | A4 Internal | Threshold placeholders used ALL_CAPS names instead of actual setting references | Replaced all placeholders with actual setting names (e.g., seller_low_trust_threshold (S29)) | trust-engine.md A4.1 |
| 4 | GAP-A4-65 | A4 Internal | A4.3 VIOLATION_RECORDED said "Formal violation created" but A4.5 says violations are always admin-created | Changed to "Opens A4.5 violation creation form pre-populated with complaint details" | trust-engine.md A4.3 |
| 5 | GAP-A4-66 | A4 Internal | A4.3 WARNING_ISSUED said "feeds into A4.6" but no mechanism defined | Changed to "Creates a LOW violation (A4.5) on seller — which triggers A4.6 ladder" | trust-engine.md A4.3 |
| 6 | GAP-A4-3 | A4↔A1 | ST-1 (SLA breach) sourced from "A1.5" but AUTO_APPROVED check involves A1.4 | Updated source to "A1.5 / A1.4 — where previous_line_state = AUTO_APPROVED" | trust-engine.md A4.1 |
| 7 | GAP-A4-5 | A4↔A1 | ST-6 (fulfillment timeout) was HIGH severity but A1.10 doesn't auto-cancel post-payment — fault may be ambiguous | Changed severity to CONTEXT (admin determines fault, like BT-7) | trust-engine.md A4.1 |
| 8 | GAP-A4-14 | A4↔A1 | No trust signal for seller non-response during negotiation (A1.1 Option A counter-offer timeout) | Added ST-13: Negotiation non-response (A1.1, LOW) | trust-engine.md A4.1 |
| 9 | GAP-A4-17 | A4↔A1 | No trust signal for admin-ordered cancellation where seller is at fault (A1.7 escalation) | Added ST-14: Admin-ordered cancellation seller fault (A1.7/A2.5, HIGH) | trust-engine.md A4.1 |
| 10 | GAP-A4-20 | A4↔A2 | BT-3 source listed "A1.1" but payment non-compliance is A1.2 Option B | Updated source to "A1.2 — Option B" | trust-engine.md A4.1 |
| 11 | GAP-A4-23 | A4↔A2 | ST-8 and BT-7 sourced from "A2.2" but escalation resolution is A2.5 | Updated ST-8 source to "A2.5 — admin force-confirms via T-30a", BT-7 to "A2.5". Added T-30a/b/c outcome mapping | trust-engine.md A4.1 |
| 12 | GAP-A4-1 | A4↔A1 | A1.0 Related Documents table had no A4 entry | Added A4 row to Related Documents table | state-machine.md A1.0 |
| 13 | GAP-A4-6 | A4↔A1 | A4.6 defines buyer suspension but A1.7 had no BUYER_SUSPENDED cancellation code | Added BUYER_SUSPENDED to A1.7 system cancellation codes | state-machine.md A1.7 |
| 14 | GAP-A4-7 | A4↔A1 | A4.6 mentions "active order handling" for buyer suspension but A1.11 had no corresponding section | Added full "Buyer Suspension — Impact on Active Orders" section to A1.11 with pre/mid/post-payment handling | state-machine.md A1.11 |
| 15 | GAP-A4-25 | A4↔A2 | A2.0 had no Related Documents table cross-referencing A4 | Added Related Documents table to A2.0 | payment-model.md A2.0 |
| 16 | GAP-A4-29 | A4↔A2 | A2.5 admin actions said vague "Record violation" without specifying A4.5 violation codes | Replaced with specific codes: V-S3 SEVERE (dishonesty), V-S1 MEDIUM (non-response), V-B3 SEVERE (buyer fraud). Referenced A4.6 ladder for suspension | payment-model.md A2.5 |
| 17 | GAP-A4-37 | A4↔A2 | A2.5 force-confirm said "Automatic violation" contradicting A4.5 admin-only rule | Changed to "Violation created" — T-30a IS the admin judgment. Mapped to V-S3 or V-S1 per A4.5 | payment-model.md A2.5 |
| 18 | GAP-A4-46 | A4↔B1 | A4 references "B1.2 direction rule" but B1 is a sparse checklist with no formal spec | Added forward-reference note to B1.2 documenting A4's contracts that must be validated when B1 expands | system-design.md B1.2 |
| 19 | GAP-A4-48 | A4↔B3 | A4 attributes "explainability principle" to B3.3 but B3 only has a 3-item checklist | Added detailed audit requirements from A4 to B3.3: score recalculation, complaint verification, violation creation, suspension changes, appeal decisions | audit-system.md B3.3 |
| 20 | GAP-A4-50 | A4↔B5.P | A4.6 Level 4 requires Super Admin approval for permanent suspension — B5.P didn't mention this | Added 3 permission rules: Super Admin required for PERMANENTLY_SUSPENDED, different admin for appeals, only Trust/Moderation Admin can create violations | permissions-rbac.md P5 |

### MEDIUM Priority — Resolved

87 MEDIUM gaps identified across 4 analysis categories and resolved. Summary by theme:

**A4 Internal Consistency (25 gaps — GAP-M-A4INT-01 to -25):**

| # | GAP ID | Theme | Resolution |
|---|--------|-------|------------|
| 1 | A4INT-01 | S30 still said "Warning" | Changed to "Low Trust" in settings table |
| 2 | A4INT-02 | A4.0 listed A1 signals as ST-1 to ST-7 | Updated to ST-1 to ST-14, BT-1 to BT-7 |
| 3 | A4INT-03 | A4.5 signal range said ST-1 to ST-12 | Updated to ST-1 to ST-15 with examples |
| 4 | A4INT-04 | "RESOLVED" not a valid complaint state | Changed to VERIFIED/REJECTED/CLOSED_INSUFFICIENT |
| 5 | A4INT-05 | CE-2 window contradiction (SHIPPED vs COMPLETED) | Added fallback: S39 from SHIPPED if not yet COMPLETED |
| 6 | A4INT-06 | WARNING_ISSUED "auto-creates" contradicts admin-only | Reworded: admin selection IS the deliberate action |
| 7 | A4INT-07 | LOW severity said "no violations defined" but WARNING_ISSUED creates LOW | Added WARNING_ISSUED-derived violation as example |
| 8 | A4INT-08 | Level 1 trigger excluded LOW violations | Changed to "First LOW, MEDIUM, or HIGH violation" |
| 9 | A4INT-09 | Trust score scale undefined (4.2/5 vs 85/100) | Declared 0-100 scale. Removed ambiguous display |
| 10 | A4INT-10 | Integration Points omitted SP-2, SP-4, BP-3 | Added all missing positive signals to table |
| 11 | A4INT-11 | ST-10 named "Low average rating" but fires on all | Renamed to "Rating received" with PROPORTIONAL severity |
| 12 | A4INT-12 | No signal-to-window mapping by severity | Added explicit mapping: SEVERE/HIGH→180d, MEDIUM/LOW→90d, PROPORTIONAL→365d |
| 13 | A4INT-13 | No complaint severity→violation severity mapping | Added guideline: MINOR→LOW, STANDARD→MEDIUM/HIGH, SEVERE→HIGH/SEVERE |
| 14 | A4INT-14 | S41 measures pickup but audit field measures total | Added time_to_pickup_hours field separate from time_to_decision_hours |
| 15 | A4INT-15 | No seller notification for CLOSED_INSUFFICIENT | Added notification row for seller |
| 16 | A4INT-16 | V-S9/V-B5 "Varies" not in severity table | Added note: admin assigns severity, could appear in any row |
| 17 | A4INT-17 | AG-4 penalty had no signal code | Added BT-8: Complaint abuse (AG-4 trigger), HIGH |
| 18 | A4INT-18 | No rating decay window in time windows table | Added 365-day window for individual rating contributions |
| 19 | A4INT-19 | trust_daily undefined | Defined in A4.1: nightly snapshot, canonical for external consumers |
| 20 | A4INT-20 | Weight labels same as severity labels (High/Medium/Low) | Changed to Primary/Secondary/Tertiary for weights |
| 21 | A4INT-21 | S33 shared for seller/buyer evaluation | Added S56 min_orders_for_buyer_stable_score |
| 22 | A4INT-22 | Complaint window for SHIPPED has no expiry anchor | Added fallback: S39 from SHIPPED, resets on COMPLETED |
| 23 | A4INT-23 | S49 timer reset undefined on WARNING re-entry | Clarified: S49 resets from downgrade date |
| 24 | A4INT-24 | "(A4.1-S1 below)" wrong reference | Changed to "(S32 below)" |
| 25 | A4INT-25 | SP-3 ambiguous "4+ stars" without dimension | Updated to "RD-5 (Overall Satisfaction)" |

**A4↔A1 Cross-Document (25 gaps — GAP-M-A4A1-01 to -25):**

| # | GAP ID | Theme | Resolution |
|---|--------|-------|------------|
| 1 | A4A1-01 | A4.0 undercounted A1 signals | Merged with A4INT-02 fix above |
| 2 | A4A1-02 | ST-2 source imprecise | Updated to "A1.7 (Seller Revoke) / A1.6" |
| 3 | A4A1-03 | ST-4 missed AWAITING_BUYER_DECISION path | Added state + T-19 reference |
| 4 | A4A1-04 | Integration Points missing ST-14 in A1 row | Added ST-14 and other missing signals |
| 5 | A4A1-05 | A1.3 COMPLETED said "eligible for rating" only | Added "and complaint (A4.3)" + complaint/dispute clarification |
| 6 | A4A1-06 | A1.10 no mention of complaints from SHIPPED | Added complaint note to A1.10 disputes section |
| 7 | A4A1-07 | T-43/T-44 IDs used without context | Added "per A1.13" to each reference |
| 8 | A4A1-08 | Effective complaint window from SHIPPED not spelled out | Added ~66 day calculation note in CE-2 |
| 9 | A4A1-09 | A1.7 uses "flag buyer/seller" without signal codes | Replaced with specific BT-2/BT-1 signal references |
| 10 | A4A1-10 | A1.2 uses "trust mark" instead of signal code | Changed to "trust signal BT-3 (A4.1, LOW)" |
| 11 | A4A1-11 | A1.9 S14 unaware of A4 dynamic reduction | Added Trust Engine Policy Layer note |
| 12 | A4A1-12 | A1.2 no admin pre-approval gate for S28 | Added check #12 to pre-checkout validation |
| 13 | A4A1-13 | A1.2 no SOFT_BLOCK check on seller | Added check #11 to pre-checkout validation |
| 14 | A4A1-14 | A1.8 T7 no per-buyer override mention | Added S15 halving + A4.1 Policy Layer note to T7 |
| 15 | A4A1-15 | RE-1 "terminal state" phrasing ambiguous | Changed to "A1.3/A1.12 (COMPLETED only, others NOT eligible)" |
| 16 | A4A1-16 | A1.12 no rating/complaint post-terminal note | Added note: COMPLETED triggers rating (S36) and complaint (S39) windows |
| 17 | A4A1-17 | A4.6 seller suspension table groups states | Added "See A1.11 for detailed per-state handling" note |
| 18 | A4A1-18 | A4.6 buyer suspension table omits some states | Added "See A1.11 for complete per-state handling" note |
| 19 | A4A1-19 | Complaint vs dispute auto-completion confusion | Added clarification in A1.3 COMPLETED state |
| 20 | A4A1-20 | BT-1 conflated non-payment with decision timeout | Narrowed BT-1 to PAYMENT_TIMEOUT, noted BT-5 covers decision timeout |
| 21 | A4A1-21 | A1.11 "suspend seller" unlinked to A4.6 | Added progressive ladder cross-reference + V-S1 |
| 22 | A4A1-22 | ST-9 source missing A1.11 dual-reference | Updated to "A2.3 / A1.11" |
| 23 | A4A1-23 | DELIVERED missing from seller suspension table | Added DELIVERED row to A4.6 seller suspension |
| 24 | A4A1-24 | Buyer negotiation non-response has no signal | Added explicit asymmetry note explaining why |
| 25 | A4A1-25 | A1.5/A1.7 "see A4" without signal codes | Replaced with ST-1/ST-2 specific references |

**A4↔A2 Cross-Document (15 gaps — GAP-M-A4A2-01 to -15):**

| # | GAP ID | Theme | Resolution |
|---|--------|-------|------------|
| 1 | A4A2-01 | payment_window halving ownership ambiguous | Added Policy Layer enforcement note to A2.2 |
| 2 | A4A2-02 | A4.0 A2 cross-refs asymmetric | Updated A4.0 to include BP-1, ST-14, V-S3, V-B3 |
| 3 | A4A2-03 | A2.2 "trust violation" terminology loose | Reworded to "strike + trust signal ST-3" |
| 4 | A4A2-04 | A2.2 rejection history "see A4" vague | Changed to specific BT-6 reference with severity |
| 5 | A4A2-05 | A2.3 "ranking drop" immediate implication | Changed to "cumulative effect may lead to ranking drop" |
| 6 | A4A2-06 | No trust path for refund refusal | Added V-S9 ToS violation covers refund refusal |
| 7 | A4A2-07 | No trust correction for wrongful force-confirm | Added trust correction note in T-30 mapping |
| 8 | A4A2-08 | A2.1 buyer tiers not defined in A4 | Added buyer classification tier note in A4.7 |
| 9 | A4A2-09 | BP-1 trigger not documented in A2 | Added BP-1 trigger to A2.2 rejection history note |
| 10 | A4A2-10 | PAYMENT complaint vs A2.5 escalation overlap | Added coordination note under PAYMENT category |
| 11 | A4A2-11 | A2.1 S14 unaware of A4 override | Added Trust Engine note to A2.1 flood protection |
| 12 | A4A2-12 | T-32 trust signals undefined | Added T-32 clarification in T-30 mapping |
| 13 | A4A2-13 | No escalation-opened notification | Added N11 to A2.4 notification table |
| 14 | A4A2-14 | A2.5 T-30c "violation on buyer" misaligned | Changed to "trust signal BT-7 HIGH + admin may create V-B3" |
| 15 | A4A2-15 | No admin-to-seller investigation notification | Added N12 to A2.4 notification table |

**A4↔Other Documents (22 gaps — GAP-M-A4OTH-01 to -22):**

| # | GAP ID | Theme | Resolution |
|---|--------|-------|------------|
| 1 | A4OTH-01 | A0 Trust/Moderation Admin too sparse | Expanded role with sub-responsibilities |
| 2 | A4OTH-02 | No ST-15 for PRICING_ERROR | Added ST-15 (MEDIUM, seller-attributable only) |
| 3 | A4OTH-03 | B2.3 violations no schema | Expanded with full 13-field schema |
| 4 | A4OTH-04 | B2.3 complaints no schema | Expanded with complaints + decisions tables |
| 5 | A4OTH-05 | B2.3 ratings no schema | Expanded with full rating table schema |
| 6 | A4OTH-06 | C3.2 "per order line" contradicts A4.2 | Updated to "per order" with A4.2 reference |
| 7 | A4OTH-07 | A0.S missing S27-S56 | Added all 36 settings to A0.S registry |
| 8 | A4OTH-08 | D2 too sparse for A4 | Expanded with specific A4 section references |
| 9 | A4OTH-09 | A5.6 abuse scenarios unchecked | Checked items with AG/signal references |
| 10 | A4OTH-10 | B1.5 trust_daily not connected to A4 | Added A4.7/A4.1 ranking cross-references |
| 11 | A4OTH-11 | B2.3 trust_current/daily no schema | Expanded with full trust table schemas |
| 12 | A4OTH-12 | No PRICING complaint category | Added note: use ACCURACY/COMMUNICATION for price mismatch |
| 13 | A4OTH-13 | B3.2 pricing_source values wrong | Updated to CONTRACT/PROMOTIONAL/RELATIONSHIP/DEFAULT/NEGOTIATED |
| 14 | A4OTH-14 | D1 no trust monitoring | Added 5 trust monitoring items |
| 15 | A4OTH-15 | A3.4 dangling A4 forward reference | Updated to "deferred to future phase" |
| 16 | A4OTH-16 | C3.1 too sparse for A4.2 display | Expanded with 9 specific display items |
| 17 | A4OTH-17 | C3.3 too sparse for A4.3/A4.4 | Expanded with 8 specific complaint UI items |
| 18 | A4OTH-18 | PRICING_ERROR attribution unclear | Added attribution rule to ST-15 definition |
| 19 | A4OTH-19 | B2.3 no suspension schema | Added user_account_status + suspension_history tables |
| 20 | A4OTH-20 | A5 no new seller edge cases | Added fresh-start item to A5.6 |
| 21 | A4OTH-21 | B1.3 no A4 event contracts | Added Trust Engine event consumption note |
| 22 | A4OTH-22 | Trust tightening and discount eligibility | Added clarifying note: not affected in Phase X |

### LOW Priority — Resolved

77 LOW gaps identified across 3 analysis categories (28 internal, 21 A4↔A1, 28 A4↔other). After deduplication, ~55 unique fixes applied. Summary by theme:

| Theme | Count | Scope |
|-------|-------|-------|
| Terminology remnants ("trust mark", "flag buyer") | 8 | A1 locations not caught by MEDIUM fixes |
| Stale cross-references (signal ranges, code counts) | 6 | A4 TOC, A4.0 Related Docs, A1.G |
| Arabic/English consistency | 1 | A4.0 Scope Summary translated to English |
| Placeholder removal (fileciteturn) | 1 | A4 header cleaned |
| Missing Related Documents entries | 1 | Added B/C/D rows to A4.0 |
| Emoji inconsistency removed | 1 | A4.6 notifications/levels now text-only |
| Heading polish (Core Principle context) | 7 | Each section now has unique heading |
| Redundant direction rule shortened | 2 | A4.2, A4.3 now cross-ref A4.1 |
| Future phase label standardized | 4 | All now say "Future phase" |
| Decay buffer formally specified | 1 | Duration = original window |
| Inline setting references added | 3 | S42/S43, S55, S35/RE-3 |
| Signal code corrections (BT-1→BT-2) | 2 | A1.7 buyer cancellation |
| "Auto-violation" wording fixed | 1 | A1.13 T-30a |
| C3 UI completeness | 5 | RD-6, S56, rating response, all-or-nothing, PERMANENTLY_SUSPENDED |
| B2/B3 field naming | 2 | trust_current note, price_source fields |
| D1 monitoring expansion | 1 | Added rating fraud monitoring |
| Other cross-document polish | ~10 | Various formatting, reference, annotation fixes |

---

### Notes / Findings Template
- **Finding:**
- **Where:** (signal/metric/policy)
- **Impact:**
- **Suggested fix:**
- **Owner:**
