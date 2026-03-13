# Pricing Engine Implementation Plan

## Customizable Products (PER_AREA + Modifiers) Working with PER_UNIT

---

## Current State

| Layer | What Exists | Status |
|-------|------------|--------|
| **DB: products** | `has_variants`, `is_customizable`, no `pricing_model` | Missing pricing model |
| **DB: product_variants** | `attributes` JSONB, `base_price`, `stock_quantity` | OK for PER_UNIT |
| **DB: prices** | `min_quantity`, `max_quantity`, quantity tiers | No area-based ranges |
| **DB: cart_items** | `quantity`, `unit_price`, `total_price` | No dimensions stored |
| **Backend: PricingService** | `calculatePrice()` with quantity tiers + discounts | No area calculation |
| **Frontend: VariantsTab** | Cartesian matrix from category attributes | OK for PER_UNIT |
| **Frontend: PricingTab** | Quantity tier editing per variant | No area pricing UI |
| **Frontend: Storefront** | VariantSelector + PriceCalculationPanel + AddToCartPanel | No dimension inputs |
| **Frontend: Cart** | Quantity editing, grouped by seller | No dimension display |

---

## Target Architecture

### Pricing Models (Product-Level)

```
PER_UNIT    → Customer selects variant + quantity → price × qty
PER_AREA    → Customer selects variant + enters width/height + quantity → price_per_m² × area × qty
BOTH        → Customer chooses mode (ready panel OR custom cut)
```

### Pricing Layers (Applied in Order)

```
1. Base Price        → per variant (from price table or variant.basePrice)
2. Modifiers         → additive/multiplicative adjustments (NEW)
3. Area Calculation   → width × height = area in m² (NEW, PER_AREA only)
4. Range Pricing     → area-based brackets override base (NEW)
5. Quantity Tiers    → existing min/max quantity discounts
6. Waste Factor      → multiplier for material waste (NEW, future)
7. Cutting Fee       → flat fee per cut (NEW, future)
8. Minimum Charge    → floor price regardless of area (NEW, future)
```

---

## Phase 1: PER_UNIT + PER_AREA Foundation

**Goal:** A factory can create a glass product where customers enter width × height to get a price per m².

### Phase 1.1: Database Changes

#### Migration: `V__add_pricing_model.sql`

```sql
-- 1. Pricing model enum
CREATE TYPE kufa.pricing_model AS ENUM ('PER_UNIT', 'PER_AREA', 'BOTH');

-- 2. Add pricing_model to products
ALTER TABLE kufa.products
  ADD COLUMN pricing_model kufa.pricing_model DEFAULT 'PER_UNIT';

-- 3. Add dimension constraints to products (for PER_AREA)
ALTER TABLE kufa.products
  ADD COLUMN dimension_unit VARCHAR(20) DEFAULT 'cm',        -- cm, mm, m, inch
  ADD COLUMN min_width DECIMAL(10,2),                         -- minimum allowed width
  ADD COLUMN max_width DECIMAL(10,2),                         -- maximum allowed width
  ADD COLUMN min_height DECIMAL(10,2),                        -- minimum allowed height
  ADD COLUMN max_height DECIMAL(10,2),                        -- maximum allowed height
  ADD COLUMN width_step DECIMAL(10,2) DEFAULT 1,              -- increment step
  ADD COLUMN height_step DECIMAL(10,2) DEFAULT 1;             -- increment step

-- 4. Add dimensions to cart_items (customer-entered values)
ALTER TABLE kufa.cart_items
  ADD COLUMN width DECIMAL(10,2),       -- customer-entered width
  ADD COLUMN height DECIMAL(10,2),      -- customer-entered height
  ADD COLUMN area DECIMAL(12,4),        -- calculated area in m²
  ADD COLUMN pricing_model VARCHAR(20), -- snapshot: PER_UNIT or PER_AREA
  ADD COLUMN dimension_unit VARCHAR(20);-- snapshot: cm, mm, m, inch

-- 5. Prices table: add price_type to distinguish unit vs area prices
ALTER TABLE kufa.prices
  ADD COLUMN price_type VARCHAR(20) DEFAULT 'PER_UNIT';  -- PER_UNIT or PER_AREA
```

**Why these changes:**
- `pricing_model` on product tells the entire system how to price this product
- Dimension constraints let the factory define valid width/height ranges
- `cart_items` stores the customer's entered dimensions (needed for order history, re-ordering)
- `price_type` on prices allows a variant to have both a per-unit price AND a per-m² price (for BOTH mode)

### Phase 1.2: Backend Changes

#### 1. Product Entity + DTO

**File:** `Product.java`
```
+ pricingModel (enum: PER_UNIT, PER_AREA, BOTH) default PER_UNIT
+ dimensionUnit (String) default "cm"
+ minWidth, maxWidth, minHeight, maxHeight (BigDecimal)
+ widthStep, heightStep (BigDecimal)
```

**File:** `ProductDto.java` / `ProductCreateRequest.java`
```
+ pricingModel, dimensionUnit, minWidth, maxWidth, minHeight, maxHeight, widthStep, heightStep
```

#### 2. CartItem Entity + DTO

**File:** `CartItem.java`
```
+ width, height (BigDecimal)      — customer-entered
+ area (BigDecimal)               — calculated
+ pricingModel (String)           — snapshot
+ dimensionUnit (String)          — snapshot
```

**File:** `AddToCartRequest.java`
```
+ width, height (BigDecimal)      — sent from frontend for PER_AREA products
+ pricingModel (String)           — PER_UNIT or PER_AREA (for BOTH mode, customer's choice)
```

#### 3. PricingService Changes

**File:** `PricingService.java`

Current `calculatePrice(request)` flow:
```
1. Find price list → find price → apply quantity tier → apply discounts → return
```

New flow:
```
1. Determine pricing model (from request or product)
2. Find price list → find price (matching price_type)
3. IF PER_AREA:
   a. Validate dimensions (within product's min/max constraints)
   b. Calculate area = width × height (convert to m² based on dimension_unit)
   c. Multiply: base_price_per_m² × area = unit_price
4. Apply quantity tier discounts
5. Apply bulk discounts
6. Return response with area breakdown
```

**PriceCalculationRequest** additions:
```
+ width, height (BigDecimal)
+ pricingModel (String)          — for BOTH mode
```

**PriceCalculationResponse** additions:
```
+ area (BigDecimal)              — calculated area in m²
+ pricePerUnit (BigDecimal)      — for PER_AREA: base × area
+ pricingModel (String)          — what model was used
+ dimensionBreakdown (String)    — e.g. "1.5m × 2.0m = 3.0 m²"
```

#### 4. CartService Changes

**File:** `CartService.java`

`addToCart()`:
```
- IF product.pricingModel is PER_AREA or BOTH:
  - Validate width/height are provided
  - Calculate area
  - Store width, height, area, pricingModel, dimensionUnit in cart_item
- Calculate price using PricingService (pass dimensions)
- Store unit_price and total_price
```

`calculatePriceForCart()`:
```
- Pass dimensions from cart_item to PricingService
```

### Phase 1.3: Frontend Changes

#### 1. Product Form — General Info Tab

**File:** `general-info-tab.tsx`

Add **Pricing Model** section (visible when category supports it or always):

```
┌─ Pricing Model ──────────────────────────────┐
│ ○ Per Unit (PER_UNIT)     — Fixed price each  │
│ ○ Per Area (PER_AREA)     — Price per m²      │
│ ○ Both                    — Customer chooses   │
└───────────────────────────────────────────────┘
```

When PER_AREA or BOTH is selected, show dimension constraints:

```
┌─ Dimension Settings ─────────────────────────┐
│ Unit: [cm ▼]                                  │
│ Width:  Min [___] Max [___] Step [___]        │
│ Height: Min [___] Max [___] Step [___]        │
└───────────────────────────────────────────────┘
```

#### 2. Variants Tab — Price Label

**File:** `variants-tab.tsx`

Change the "Price" column header based on product's pricing model:
- PER_UNIT → "Price" (as-is)
- PER_AREA → "Price / m²"
- BOTH → "Price / m² (or Unit)"

No other changes needed — variants still work the same way (Thickness × Color = variant). The pricing model doesn't change how variants are created.

#### 3. Pricing Tab — Price Type

**File:** `pricing-tab.tsx`

When creating/editing prices, show price type:
- PER_UNIT products → all prices are PER_UNIT (hidden field)
- PER_AREA products → all prices are PER_AREA (hidden field)
- BOTH products → each price row shows a toggle: PER_UNIT / PER_AREA

#### 4. Storefront — Dimension Inputs

**File:** `PriceCalculationPanel.tsx`

For PER_AREA products, add dimension inputs ABOVE the quantity selector:

```
┌─ Dimensions ─────────────────────────────────┐
│ Width:  [____] cm    (min: 30, max: 300)     │
│ Height: [____] cm    (min: 30, max: 300)     │
│ Area:   1.50 m²     (auto-calculated)        │
└───────────────────────────────────────────────┘
┌─ Quantity ───────────────────────────────────┐
│ [-]  [  2  ]  [+]                            │
└───────────────────────────────────────────────┘
┌─ Price ──────────────────────────────────────┐
│ Price per m²:     18.000 KWD                 │
│ Area:             1.50 m²                    │
│ Price per piece:  27.000 KWD                 │
│ Quantity:         × 2                        │
│ ─────────────────────────────                │
│ Total:            54.000 KWD                 │
└───────────────────────────────────────────────┘
```

For BOTH products, add mode selector:

```
┌─ How do you want to buy? ────────────────────┐
│ ○ Ready Panel (fixed price)                   │
│ ○ Custom Cut (enter dimensions)               │
└───────────────────────────────────────────────┘
```

#### 5. Storefront — AddToCartPanel

**File:** `AddToCartPanel.tsx`

Pass dimensions to `addToCart`:
```typescript
addToCart({
  userId, userType, productId, variantId, sellerCompanyId, quantity,
  // NEW:
  width: dimensions?.width,
  height: dimensions?.height,
  pricingModel: selectedMode,  // 'PER_UNIT' or 'PER_AREA'
})
```

#### 6. Cart Page — Dimension Display

**File:** `cart-content.tsx`

For PER_AREA items, show dimensions in the cart item row:
```
┌──────────────────────────────────────────────┐
│ [img] Glass Panel 6mm                        │
│       Dimensions: 150cm × 200cm = 3.0 m²    │
│       Qty: 2 × 27.000 KWD = 54.000 KWD      │
└──────────────────────────────────────────────┘
```

---

## Phase 2: Price Modifiers

**Goal:** Factory can define additive/multiplicative adjustments (e.g., Reflective +4 KWD/m², Edge Polish +2 KWD/m²).

### Phase 2.1: Database

#### Migration: `V__add_price_modifiers.sql`

```sql
-- Price modifiers table
CREATE TABLE kufa.price_modifiers (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES kufa.products(id),
    variant_id BIGINT REFERENCES kufa.product_variants(id),  -- NULL = applies to all variants
    name VARCHAR(255) NOT NULL,
    name_ar VARCHAR(255),
    modifier_type VARCHAR(20) NOT NULL,  -- 'ADDITIVE' or 'MULTIPLICATIVE'
    value DECIMAL(12,3) NOT NULL,        -- +4.000 or ×1.15
    is_per_area BOOLEAN DEFAULT false,   -- true = per m², false = flat
    is_optional BOOLEAN DEFAULT true,    -- customer can select/deselect
    is_active BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cart item selected modifiers (junction table)
CREATE TABLE kufa.cart_item_modifiers (
    id BIGSERIAL PRIMARY KEY,
    cart_item_id BIGINT NOT NULL REFERENCES kufa.cart_items(id) ON DELETE CASCADE,
    modifier_id BIGINT NOT NULL REFERENCES kufa.price_modifiers(id),
    modifier_name VARCHAR(255) NOT NULL,     -- snapshot
    modifier_value DECIMAL(12,3) NOT NULL,   -- snapshot
    modifier_type VARCHAR(20) NOT NULL,      -- snapshot
    calculated_amount DECIMAL(12,3) NOT NULL -- actual $ added/multiplied
);
```

### Phase 2.2: Backend

- **PriceModifier** entity + repository + service (CRUD)
- **PriceModifierController** — factory manages modifiers for their products
- **PricingService** — after base price, apply selected modifiers:
  ```
  adjustedPrice = basePrice
  for each selected modifier:
    if ADDITIVE:  adjustedPrice += modifier.value
    if MULTIPLICATIVE: adjustedPrice *= modifier.value
  ```
- **PriceCalculationRequest** additions: `selectedModifierIds: List<Long>`
- **PriceCalculationResponse** additions: `modifierBreakdown: List<{name, type, value, amount}>`

### Phase 2.3: Frontend

#### Factory Side — Pricing Tab Sub-Tab: "Adjustments"

```
┌─ Modifiers ──────────────────────────────────────────────┐
│ Name            Name (AR)      Type       Value  Per m²  │
│ ─────────────────────────────────────────────────────────│
│ Reflective      عاكس          Additive   +4.000  ✓      │
│ Insulated       معزول          Additive   +6.000  ✓      │
│ Edge Polish     تلميع الحواف    Additive   +2.000  ✓      │
│ [+ Add Modifier]                                         │
└──────────────────────────────────────────────────────────┘
```

#### Customer Side — PriceCalculationPanel

Show optional modifiers as checkboxes:

```
┌─ Options ────────────────────────────────────┐
│ ☐ Reflective Coating    (+4.000 KWD/m²)     │
│ ☐ Insulated             (+6.000 KWD/m²)     │
│ ☐ Edge Polishing        (+2.000 KWD/m²)     │
└───────────────────────────────────────────────┘
```

Price updates live as modifiers are toggled.

---

## Phase 3: Area Range Pricing

**Goal:** Price per m² changes based on total area (bigger = cheaper).

### Phase 3.1: Database

#### Migration: `V__add_area_ranges.sql`

```sql
CREATE TABLE kufa.price_area_ranges (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES kufa.products(id),
    variant_id BIGINT REFERENCES kufa.product_variants(id),  -- NULL = all variants
    min_area DECIMAL(10,4) NOT NULL,      -- m² lower bound (inclusive)
    max_area DECIMAL(10,4),               -- m² upper bound (NULL = infinity)
    price_adjustment DECIMAL(12,3),       -- override price per m² (if set)
    discount_percent DECIMAL(5,2),        -- OR percentage discount
    is_active BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0
);
```

### Phase 3.2: Backend

- **PriceAreaRange** entity + repository + service
- **PricingService** — after calculating area, find matching range:
  ```
  calculatedArea = width × height (in m²)
  range = findRange(productId, variantId, calculatedArea)
  if range.priceAdjustment:
    pricePerM2 = range.priceAdjustment  // override
  else if range.discountPercent:
    pricePerM2 = basePrice × (1 - range.discountPercent/100)
  ```

### Phase 3.3: Frontend

#### Factory Side — Pricing Tab Sub-Tab: "Ranges"

```
┌─ Area Ranges ────────────────────────────────────────────┐
│ From (m²)   To (m²)   Price/m² (override)   Discount %  │
│ ──────────────────────────────────────────────────────── │
│ 0.00        1.00      22.000                 -           │
│ 1.00        3.00      20.000                 -           │
│ 3.00        ∞         18.000                 -           │
│ [+ Add Range]                                            │
└──────────────────────────────────────────────────────────┘
```

#### Customer Side — PriceCalculationPanel

Show range info in price breakdown:
```
Base price:      20.000 KWD/m²
Area:            3.5 m² (> 3m² range)
Range discount:  18.000 KWD/m² applied
```

---

## Phase 4: Industrial Parameters (Future)

**Goal:** Waste factor, cutting fee, minimum charge area.

### Database

```sql
ALTER TABLE kufa.products
  ADD COLUMN waste_factor DECIMAL(5,4) DEFAULT 1.0000,   -- e.g., 1.05 = 5% waste
  ADD COLUMN cutting_fee DECIMAL(12,3) DEFAULT 0,         -- flat fee per order
  ADD COLUMN min_charge_area DECIMAL(10,4);                -- minimum billable area in m²
```

### Pricing Calculation (Extended)

```
1. Base price per m² (from variant price)
2. + Modifiers (additive/multiplicative)
3. × Area (width × height, converted to m²)
4. Apply area range pricing (if defined)
5. × Waste factor (e.g., 1.05)
6. Apply minimum charge area (if area < min, use min)
7. × Quantity
8. + Cutting fee (flat, once per order or per piece)
9. Apply quantity tier discounts
10. = Final price
```

---

## Phase 5: Multiple Base Keys + Origin Multiplier (Future)

### Database

```sql
-- Origin multipliers
CREATE TABLE kufa.price_origin_multipliers (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES kufa.products(id),
    origin VARCHAR(100) NOT NULL,      -- 'China', 'Turkey', 'Italy'
    multiplier DECIMAL(5,4) NOT NULL,  -- 1.00, 1.05, 1.15
    is_active BOOLEAN DEFAULT true
);

-- Price overrides (override > all calculation)
CREATE TABLE kufa.price_overrides (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL,
    variant_id BIGINT,
    relationship_id BIGINT,          -- specific merchant/customer
    override_price DECIMAL(12,3),
    is_quote_only BOOLEAN DEFAULT false,  -- hide price, show "Request Quote"
    notes TEXT,
    is_active BOOLEAN DEFAULT true
);
```

This connects to the existing multi-base-key concept (Level 8) where variant attributes like Type + Thickness or Grade + Thickness form compound keys.

---

## Implementation Order & Progress Tracker

### Phase 1: PER_UNIT + PER_AREA Foundation
- [ ] **1.1** Flyway migration: `pricing_model` on products, dimensions on cart_items, `price_type` on prices
- [ ] **1.2** Backend: Product entity + DTO (add pricingModel, dimension fields)
- [ ] **1.3** Backend: CartItem entity + DTO (add width, height, area, pricingModel)
- [ ] **1.4** Backend: PricingService — area calculation logic in `calculatePrice()`
- [ ] **1.5** Backend: CartService — pass dimensions, validate, store
- [ ] **1.6** Frontend: General Info Tab — pricing model selector + dimension constraints
- [ ] **1.7** Frontend: Variants Tab — price column label based on pricingModel
- [ ] **1.8** Frontend: Pricing Tab — price type awareness
- [ ] **1.9** Frontend: PriceCalculationPanel — dimension inputs for PER_AREA
- [ ] **1.10** Frontend: AddToCartPanel — pass dimensions to addToCart
- [ ] **1.11** Frontend: Cart page — display dimensions for PER_AREA items
- [ ] **1.12** End-to-end test: Create PER_AREA product → customer enters dimensions → add to cart → verify price

### Phase 2: Price Modifiers
- [ ] **2.1** Flyway migration: `price_modifiers` + `cart_item_modifiers` tables
- [ ] **2.2** Backend: PriceModifier entity, repository, service, controller
- [ ] **2.3** Backend: PricingService — apply modifiers in calculation
- [ ] **2.4** Frontend: Pricing Tab — "Adjustments" sub-tab for factory
- [ ] **2.5** Frontend: PriceCalculationPanel — modifier checkboxes for customer
- [ ] **2.6** Frontend: Cart — display selected modifiers

### Phase 3: Area Range Pricing
- [ ] **3.1** Flyway migration: `price_area_ranges` table
- [ ] **3.2** Backend: PriceAreaRange entity, repository, service
- [ ] **3.3** Backend: PricingService — apply area ranges
- [ ] **3.4** Frontend: Pricing Tab — "Ranges" sub-tab for factory
- [ ] **3.5** Frontend: PriceCalculationPanel — show range info in breakdown

### Phase 4: Industrial Parameters (Future)
- [ ] **4.1** Migration: waste_factor, cutting_fee, min_charge_area on products
- [ ] **4.2** Backend: Extended pricing calculation
- [ ] **4.3** Frontend: Industrial parameters in product form

### Phase 5: Overrides + Quote Mode (Future)
- [ ] **5.1** Migration: price_overrides, price_origin_multipliers tables
- [ ] **5.2** Backend: Override logic in PricingService
- [ ] **5.3** Frontend: Overrides management + "Request Quote" mode

---

## Backward Compatibility

All changes are **additive**. Existing PER_UNIT products continue to work unchanged:

| Scenario | Before | After |
|----------|--------|-------|
| Existing product, no `pricing_model` set | Works as PER_UNIT | `DEFAULT 'PER_UNIT'` — same behavior |
| PricingService with no dimensions | Returns price × qty | Same — dimensions only used when pricingModel = PER_AREA |
| Cart items without width/height | `NULL` dimensions | Still NULL — PER_UNIT items don't need dimensions |
| Storefront for PER_UNIT product | Variant + quantity | Same — dimension inputs only shown for PER_AREA |
| Existing prices without `price_type` | `NULL` | `DEFAULT 'PER_UNIT'` — existing prices treated as per-unit |

**Zero breaking changes.** A factory that sells screws by the box sees no difference.

---

## Unit Conversion Reference

The system stores customer input in the product's `dimension_unit` and converts to m² for pricing:

```
cm  → m²:  (width_cm / 100) × (height_cm / 100)
mm  → m²:  (width_mm / 1000) × (height_mm / 1000)
m   → m²:  width_m × height_m
inch → m²: (width_in × 0.0254) × (height_in × 0.0254)
```

---

## Example End-to-End Flow (PER_AREA)

### Factory Creates Product

1. Product: "Custom Cut Glass" → pricingModel: `PER_AREA`
2. Dimension constraints: unit=cm, min_width=30, max_width=300, min_height=30, max_height=300
3. Variants: 4mm, 6mm, 8mm (Thickness as variant attribute)
4. Prices: 4mm = 12 KWD/m², 6mm = 18 KWD/m², 8mm = 24 KWD/m²

### Customer Buys

1. Opens product page → sees variant selector (Thickness)
2. Selects "6mm"
3. Enters Width: 150 cm, Height: 200 cm
4. System calculates: area = 1.5m × 2.0m = 3.0 m²
5. Price = 18 KWD/m² × 3.0 m² = 54.000 KWD per piece
6. Enters Quantity: 2
7. Total = 54.000 × 2 = 108.000 KWD
8. Clicks "Add to Cart"

### Cart Item Stored

```json
{
  "productId": 42,
  "variantId": 105,
  "quantity": 2,
  "width": 150.00,
  "height": 200.00,
  "area": 3.0000,
  "pricingModel": "PER_AREA",
  "dimensionUnit": "cm",
  "unitPrice": 54.000,
  "totalPrice": 108.000
}
```

---

End of Plan.
