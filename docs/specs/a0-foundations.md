# A0) Foundational Business Decisions

## A0.1 Actors & Roles ✅ DECIDED

### Platform Roles Hierarchy

```
Super Admin
│
├── Product Admin(s)
├── Registration Admin(s)
├── Support Admin(s)
├── Content Admin(s)
├── Trust/Moderation Admin(s)
├── Finance Admin(s)                [Future]
│
├── System-Automated:
│   ├── Auto-assignment (shortest queue)
│   ├── Performance dashboards
│   ├── Alerts & escalation rules
│   └── Audit logs & reports
│
└── Global Settings, Trade Matrix, Create Admins
```

#### Super Admin
- Top authority of the platform
- Creates Admins and assigns them to areas (only Super Admin can create admin accounts)
- Controls all global settings (trade matrix, feature flags, etc.)
- Reviews system-generated reports and dashboards (not human-generated)
- Can override any admin decision

#### Admins (per area)

| Admin Role | Responsibility |
|-----------|---------------|
| Product Admin | Approve/reject products |
| Registration Admin | Approve/reject factory/merchant registrations |
| Support Admin | Handle support tickets, complaints |
| Content Admin | Manage categories, attributes, banners |
| Trust/Moderation Admin | Review and moderate ratings (HIDE_TEXT, INVALIDATE, REINSTATE per A4.2), manage complaint routing (A4.3), verify complaints (evidence review, seller inquiry, severity tagging per A4.4), create violations (A4.5), manage suspension ladder Levels 1-3 (A4.6), route appeals to different admin, review pattern detection alerts, recommend permanent suspension to Super Admin |
| Finance Admin | (Future) Payment oversight, disputes |

#### System-Automated Oversight (replaces Supervisor layer)
Instead of human supervisors, the **system itself** monitors admin performance:

- **Auto-assignment:** New task → assigned to admin with shortest queue. Equal queues → round-robin.
- **Performance dashboards:** Response time, queue size, approval/rejection rate per admin — visible to Super Admin.
- **Automated alerts:** Admin taking too long, too many rejections, queue growing beyond threshold → alert to Super Admin.
- **Escalation rules:** Task not handled within SLA → auto-escalate to another admin or flag to Super Admin.
- **Audit logs:** Every admin action logged with timestamp, actor, old/new values.
- **System reports:** Weekly/monthly auto-generated reports for Super Admin.

> **Why no Supervisor layer?** At launch, you'll have a small admin team (2-5 people). Adding Supervisor/Super Supervisor roles means more RBAC complexity, more screens to build, and hiring overhead — for oversight that the system can do better and faster. If the platform grows to 50+ admins, a supervisor layer can be added later without redesign.

---

### Organization Roles (Factory / Merchant)

```
Organization Owner (Factory Admin / Merchant Admin)
│
├── Accountant
├── Marketer
├── [Other sub-users as needed]
│
└── Permissions:
    - Owner → screen-level permissions
    - Sub-users → function-level permissions (search, create, update, delete)
```

- **Owner** registered the organization. Has screen-level permissions (which screens they can access).
- **Sub-users** added by the owner. Have function-level permissions on each screen (search, create, update, delete).
- Sub-users see ONLY their organization's data (tenant isolation).

> **Detailed permission matrix → see B5 Security (permissions-rbac.md)**

---

### End Users

#### Customer
- End buyer only. No selling capability.
- No sub-users.

---

### Trade Directions (Allowed)
| From | To | Allowed | Control |
|------|----|---------|---------|
| Factory | Merchant | ✅ Primary flow | Product visibility settings |
| Factory | Factory | ✅ (raw materials, components) | Product visibility settings |
| Factory | Customer | ✅ | Product visibility settings |
| Merchant | Customer | ✅ (after inventory received) | Product visibility settings |
| Merchant | Merchant | ✅ | Super Admin matrix + Merchant's own settings |
| Merchant | Factory | ❌ | — |
| Customer | Anyone | ❌ | — |

---

## A0.2 Merchant Resell Model ✅ DECIDED

When a Merchant resells a Factory's product:
- It becomes a **separate listing** under the Merchant's store
- Whether to show **"Manufactured by Factory Y"** is a **Super Admin setting**
- Default: **hidden** (not shown)
- Reason: Merchant may object (wants it as his own), Factory may also object (product is now merchant's responsibility — bad storage, damage = not factory's fault)

---

## A0.3 Trade Matrix Control ✅ DECIDED

- **Super Admin** controls the global trade matrix (which role can sell to which role)
- **Seller** (merchant/factory) also controls from their side per product who can buy
- Both levels must allow for a trade to happen (AND logic)

---

## A0.S Super Admin Settings Registry

> Track ALL super admin settings decisions here.

| # | Setting | Scope | Default | Reason |
|---|---------|-------|---------|--------|
| S1 | `merchant_can_add_own_products` | Per merchant or global | TBD | Controls whether merchants can create their own product listings |
| S2 | `show_manufacturer_on_merchant_listing` | Global | **Hidden** | Whether merchant's resold product shows "Manufactured by Factory Y" |
| S3 | `trade_matrix` | Global | All allowed except Merchant→Factory, Customer→Anyone | Controls which role can sell to which role |
| S4 | `max_active_negotiations_ceiling` | Global | **10** | Maximum value a seller can set for concurrent negotiations per product **variant** per buyer |
| S5 | `min_negotiation_cooldown_days` | Global | **1** | Minimum cooldown days seller must set after failed negotiation |
| S6 | `seller_no_response_escalation_threshold` | Global | **3** | Number of times seller breaches Super Admin max response time (on ANY step) before escalating to platform admin |
| S7 | `max_payment_attempts` | Global | **5** | Maximum value a seller can set for payment proof attempts |
| S8 | `auto_deliver_days` | Global | **14** | Days after SHIPPED before system auto-marks DELIVERED (if buyer doesn't confirm). Reminders at 50% and 75% |
| S9 | `auto_complete_days` | Global | **7** | Days after DELIVERED before system auto-completes order (if buyer doesn't confirm receipt) |
| S10 | `min_buyer_decision_timeout_hours` | Global | **48** | Minimum hours seller must give buyer to accept/reject partial approval. Seller sets from this minimum up |
| S11 | `max_seller_response_days` | Global | **2** | Maximum days seller has to respond at ANY step (review, payment confirm, start preparing, ship). Breach = strike toward S6 |
| S12 | `max_fulfillment_days` | Global | **30** | Maximum total days from PAYMENT_CONFIRMED to SHIPPED. Safety net. Exceeded = platform admin intervenes |
| S13 | `max_payment_window_hours` | Global | **48** | Maximum payment window seller can give buyer. Prevents stock locked too long waiting for payment |
| S14 | `max_open_orders_per_buyer_per_seller` | Global | **5** | Maximum active (non-terminal) orders per buyer per seller. Flood protection against stock locking abuse |
| S15 | `non_payer_soft_threshold` | Global | **3** | Number of expired/buyer-cancelled orders in S17 window before soft warning (reduced payment window) |
| S16 | `non_payer_hard_threshold` | Global | **5** | Number of expired/buyer-cancelled orders in S17 window before buyer is RESTRICTED (blocked from checkout) |
| S17 | `non_payer_window_days` | Global | **30** | Rolling window in days for counting non-payment incidents |
| S18 | `max_approval_timeout_hours` | Global | **72** | Maximum hours seller can set for order review before auto-cancel. Prevents indefinite stock lock during review |
| S19 | `platform_checkout_enabled` | Global | **false** | Feature flag: is PLATFORM_CHECKOUT payment method available system-wide. Per-factory activation via `factory_payment_methods`. See A2.1.2 |
| S20 | `default_currency` | Global | **SAR** | Platform-wide currency. All prices, orders, payments in this currency. Multi-currency deferred to Phase Y. See A2.1 |
| S21 | `price_list_max_ranges` | Global | **20** | Max price ranges per product per list. See A3.2 |
| S22 | `default_min_order_quantity` | Global | **1** | Default MOQ if not set by seller. See A3.2 |
| S23 | `default_min_order_amount` | Global | **0** | Default minimum order amount per seller. See A3.2 |
| S24 | `price_snapshot_validity_hours` | Global | **24** | How long a checkout price snapshot is valid. See A3.5 |
| S25 | `bulk_discount_max_tiers` | Global | **10** | Max discount tiers per bulk rule. See A3.8 |
| S26 | `negotiation_price_floor_percent` | Global | **50** | Minimum negotiated price as % of listed price. See A3.6 |
| S27 | `buyer_low_trust_threshold` | Global | **40** | Buyer score below this → reduced max_open_orders. See A4.1 |
| S28 | `buyer_critical_trust_threshold` | Global | **20** | Buyer score below this → orders require admin pre-approval. See A4.1 |
| S29 | `seller_low_trust_threshold` | Global | **50** | Seller score below this → search ranking penalty. See A4.1 |
| S30 | `seller_warning_trust_threshold` | Global | **35** | Seller score below this → "Low Trust" badge. See A4.1 |
| S31 | `seller_critical_trust_threshold` | Global | **20** | Seller score below this → new products require admin pre-approval. See A4.1 |
| S32 | `trust_score_category_weights` | Global | JSON config | Weights per trust category. See A4.1 |
| S33 | `min_orders_for_stable_score` | Global | **5** | Min completed orders before seller score is stable. See A4.1/A4.7 |
| S34 | `signal_decay_grace_percent` | Global | **25** | % weight for signals past their window. See A4.1 |
| S35 | `min_order_value_for_rating` | Global | **100** | Min order total for rating eligibility (AG-2). See A4.1 |
| S36 | `rating_window_days` | Global | **30** | Days after COMPLETED to submit rating. See A4.2 |
| S37 | `rating_text_max_chars` | Global | **500** | Max chars for review text. See A4.2 |
| S38 | `seller_reply_window_days` | Global | **30** | Days to reply to rating. See A4.2 |
| S39 | `complaint_window_days` | Global | **45** | Days after COMPLETED to file complaint. See A4.3 |
| S40 | `max_complaints_per_order` | Global | **3** | Max total complaints per order. See A4.3 |
| S41 | `complaint_review_sla_hours` | Global | **48** | Target hours for complaint pickup. See A4.3 |
| S42 | `complaint_evidence_max_files` | Global | **10** | Max evidence files per complaint. See A4.3 |
| S43 | `complaint_evidence_max_size_mb` | Global | **5** | Max file size per evidence. See A4.3 |
| S44 | `ag4_rejected_complaint_threshold` | Global | **3** | REJECTED complaints before AG-4 penalty. See A4.3 |
| S45 | `seller_complaint_response_hours` | Global | **48** | Hours seller has to respond during investigation. See A4.4 |
| S46 | `complaint_appeal_days` | Global | **14** | Days to file appeal. See A4.4 |
| S47 | `base_complaint_impact_points` | Global | **5** | Base score deduction for VERIFIED complaint. See A4.4 |
| S48 | `violation_active_window_days` | Global | **180** | Days violations count toward suspension ladder. See A4.5 |
| S49 | `warning_duration_days` | Global | **90** | WARNING auto-expiry days. See A4.6 |
| S50 | `soft_block_duration_days` | Global | **30** | SOFT_BLOCK minimum days. See A4.6 |
| S51 | `temp_suspension_days` | Global | **90** | Default TEMP_SUSPENDED duration. See A4.6 |
| S52 | `permanent_appeal_months` | Global | **12** | Months before permanent appeal. See A4.6 |
| S53 | `new_seller_boost_days` | Global | **30** | Days of ranking boost for new sellers. See A4.7 |
| S54 | `new_seller_default_score` | Global | **65** | Default score for new sellers. See A4.7 |
| S55 | `new_buyer_default_score` | Global | **70** | Default score for new buyers. See A4.7 |
| S56 | `min_orders_for_buyer_stable_score` | Global | **5** | Min orders before buyer score is stable. See A4.7 |

---
