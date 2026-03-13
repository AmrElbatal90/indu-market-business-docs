# InduMarket B2B — Pricing Engine Audit Continuation Prompt

Paste everything below the line into a new Claude Code session.

---

## Project Context

I'm auditing the business documentation for **InduMarket** — a B2B industrial marketplace (Alibaba-inspired) connecting Factories, Merchants, and Customers. The audit tree has 4 branches:

- **A) Business Logic Correctness** — A1 Order Lifecycle ✅, A2 Payment Model ✅, **A3 Pricing Engine (IN PROGRESS)**, A4 Trust, A5 Edge Cases
- **B) Technical Robustness** — skeleton
- **C) Frontend/UX** — skeleton
- **D) Operational Readiness** — skeleton

**46 GAPs resolved** across 6 rounds (GAP 1–46). Next GAP number = **GAP 47**.

## Trade Matrix
Factory→Merchant, Factory→Customer, Factory→Factory, Merchant→Customer, Merchant→Merchant

## Key Decisions Already Made
- S20: `default_currency = SAR` (code uses "KWD" — needs alignment)
- Payment: Phase X = bank transfer outside platform, Phase Y = payment gateway (future)
- Price snapshot at Order Submission (locked_price on order_line)
- price_source tracking: LISTED / NEGOTIATED (A1.4)
- Settings S1–S20 in A1, S21–S24 added in A3

---

## File Locations

**Business docs (source of truth):**
- `D:\DevArea\InduMarket\GitLab\business\A_Business\pricing\pricing-engine.md` — A3 main file
- `D:\DevArea\InduMarket\GitLab\business\A_Business\order\state-machine.md` — A1 (1,490 lines, fully audited)
- `D:\DevArea\InduMarket\GitLab\business\A_Business\order\payment-model.md` — A2 (607 lines, fully audited)
- `D:\DevArea\InduMarket\GitLab\business\A_Business\00_foundations.md` — Foundation settings S1–S20

**Arabic HTML documentation:**
- `D:\DevArea\InduMarket\GitLab\business\analysis_ar\0002-a3.html` — A3 HTML page (exists, partially filled)
- `D:\DevArea\InduMarket\GitLab\business\analysis_ar\sidebar.js` — sidebar navigation (A3 section exists with A3.1–A3.3 links)
- `D:\DevArea\InduMarket\GitLab\business\analysis_ar\docs-style.css` — dark theme styles
- `D:\DevArea\InduMarket\GitLab\business\analysis_ar\0002-a2.html` — A2 HTML (reference template for patterns)

**Spring Boot code (reality check):**
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\service\PricingService.java` (962 lines)
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\entity\PriceList.java`
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\entity\Price.java`
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\entity\RelationshipCustomPrice.java`
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\entity\BulkDiscountRule.java`
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\service\PriceRangeValidationService.java`
- `D:\DevArea\InduMarket\GitLab\kufa-spring\src\main\java\com\kufa\dto\PriceCalculationResponse.java`

**ChatGPT original design session:**
- `D:\DevArea\InduMarket\GitLab\business\chatgpt_session_raw.txt` — pricing decisions at lines ~1928–2920

---

## Work Pattern (CRITICAL — follow exactly)

1. **Write business specification first** — present the section content in chat for my review
2. **Wait for my approval** ("yes", "update", etc.)
3. **Immediately update ALL 3 files** upon approval:
   - **`pricing-engine.md`** — replace the empty checklist section with full spec (mark with ✅ in heading)
   - **`0002-a3.html`** — replace the placeholder `<div class="card">` with `<div class="decided">` containing full Arabic HTML content
   - **`sidebar.js`** — add the new section link to the A3 `<details>` block
4. **Then present the next section** and repeat

**Three sources to consolidate for each section:**
- ChatGPT session raw text (original design decisions)
- Spring Boot code (what's actually implemented)
- Best practices (real-life B2B solutions)

**HTML patterns:**
- Approved sections: `<div class="decided" id="a3X"><h2><span class="decided-tag">تم الاعتماد</span> A3.X — Title</h2>...`
- Pending sections: `<div class="card" id="a3X"><h2>A3.X — Title</h2><p><em>قيد المراجعة</em></p></div>`
- Use classes: `.decided`, `.decided-tag`, `.note`, `.flow`, `.card`, `<table>`, `<code>`
- Arabic RTL, `lang="ar" dir="rtl"`
- Sidebar links use Unicode-escaped Arabic: e.g., `'\u0642\u0648\u0627\u0639\u062F'` for "قواعد"

---

## What's COMPLETED in A3

### A3.1 — Price List Structure ✅
- Price List definition, factory scoping (tenant_id), entity fields
- Tier types: DEFAULT, WHOLESALE, RETAIL, PROMOTIONAL, CONTRACT
- Default price list rules (exactly one per factory, can't disable/delete)
- Product ↔ Price List binding (many-to-many via Price entity)
- Temporal validity (two levels: list-level + price-level)
- Lifecycle operations (create, activate/deactivate, edit, archive, clone)
- Currency alignment with S20 (SAR)
- Settings: S21 (max_price_lists=20), S22 (require_default=true), S23 (no overlapping promo dates)

### A3.2 — Range / Tier Rules ✅
- Price entity fields (price_list_id, product_id, variant_id, price, compare_at_price, cost_price, currency, min/max_quantity, valid_from/until, is_active)
- Unique constraint: (price_list_id, product_id, variant_id, min_quantity, valid_from)
- 5 validation rules: R1 start from 1, R2 no gaps, R3 no overlaps, R4 infinity only last, R5 one infinity
- No enforced descending price direction (U-shaped pricing allowed)
- variant_id=NULL → applies to base product
- Setting: S24 (max_ranges_per_product_per_list=10)

### A3.3 — Pricing Priority Rules ✅
- Deterministic Fixed Priority — first match wins, NOT cheapest
- 4-level priority ladder: P1 CONTRACT → P2 PROMOTIONAL → P3 RELATIONSHIP → P4 DEFAULT
- Resolution algorithm (pseudocode with relationship check, custom price, promo list, rel list, default list)
- Price source tracking: CONTRACT | PROMOTIONAL | RELATIONSHIP | DEFAULT | NEGOTIATED
- Response fields: unit_price, price_source, price_list_id, relationship_id, selected_range, is_in_range, compare_at_price, error_code
- NO_PRICE_FOUND blocks cart addition
- Code gap: current code has P1/P3/P4 but missing P2 (PROMOTIONAL) as separate layer

---

## What's COMPLETED in A3 (continued)

### A3.4 — Buyer-Seller Relationship Impact ✅
- Relationship = approved link between buyer and seller determining pricing terms
- Three mechanisms: (1) linked price list on relationship → P3, (2) RelationshipCustomPrice → P1, (3) no relationship → P4 default only
- RelationshipCustomPrice entity fields: id, relationship_id, product_id, variant_id, custom_price, min_quantity, valid_from, valid_until, is_active
- 5 rules: one active relationship per pair, validity window, optional list linking, custom prices override lists, custom prices don't follow R1-R5 range rules
- Scenario example: شركة الأمل / مصنع الحديد المتحد — showing P1 vs P3 fallback
- Integration note with A4 (Trust Engine) — future dependency

---

## What's PENDING — Continue from here

**Present A3.5 business specification for my review, then continue with:**

### A3.5 — Snapshot Rules (قواعد التجميد)
- Snapshot at Order Submission (original price locked)
- Snapshot after negotiation (negotiated price locked)
- Snapshot prevents price changes from affecting submitted orders
- Cross-reference with A1.2 (order creation) and A1.4 (locked_price)

### A3.6 — Negotiated Price Overrides (تجاوزات التفاوض)
- Contract Override: allows price outside ranges
- Must be documented (offer versions + acceptance)
- price_source = NEGOTIATED
- Cross-reference with A1.1 (inquiry/quotation negotiation)

### A3.7 — Product Card Price Semantics (عرض السعر على بطاقة المنتج)
- "Starting From" price + qualifying quantity
- MOQ price display
- Don't mislead with unreachable cheap tiers
- UI contract between pricing engine and frontend

### After A3.7:
- Review all A3 sections holistically
- Identify GAPs between business spec and Spring Boot code (starting from GAP 47)
- Also note: BulkDiscountRule exists in code but has NO business spec — needs decision

---

## First Action

Read these files to understand current state, then **immediately save A3.4 to all 3 files** (it was already approved):
1. `D:\DevArea\InduMarket\GitLab\business\A_Business\pricing\pricing-engine.md`
2. `D:\DevArea\InduMarket\GitLab\business\analysis_ar\0002-a3.html`
3. `D:\DevArea\InduMarket\GitLab\business\analysis_ar\sidebar.js`

After saving A3.4, present A3.5 business specification for my review.
