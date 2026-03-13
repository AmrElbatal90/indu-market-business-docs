# A3) Pricing Logic Correctness — Pricing Engine

> المراجع:  
> - ملخص: fileciteturn0file5  
> - تفصيل Data/Algorithm: fileciteturn0file6  
> - Full detailed: fileciteturn0file2  

## A3.0 Scope
- Price Lists / Ranges / Relationship pricing / Seasonal
- Priority algorithm (ليس الأرخص تلقائيًا)
- Snapshot عند إرسال الطلب
- Contract override أثناء التفاوض
- قواعد عرض السعر على Product Card

---

## A3.1 Price List Structure ✅

### التعريف
قائمة الأسعار (Price List) هي مجموعة مُسمّاة ومحددة زمنياً من الأسعار ينشرها المصنع.
كل قائمة تنتمي لمصنع واحد فقط (tenant-scoped). المصنع يمكنه إنشاء قوائم متعددة.

### النطاق (Scoping)
- كل قائمة أسعار مرتبطة بـ `tenantId` واحد (= المصنع)
- لا توجد قوائم أسعار مشتركة بين مصانع (cross-factory)
- المصنع يمكنه إنشاء عدة قوائم لأغراض مختلفة (جملة، تجزئة، موسمية، عقود)

### حقول الكيان (Entity Fields)

| الحقل | النوع | مطلوب | الوصف |
|-------|-------|-------|-------|
| `id` | UUID | ✓ | معرّف فريد |
| `tenant_id` | UUID (FK) | ✓ | المصنع المالك |
| `name` | String | ✓ | اسم وصفي (مثلاً: "قائمة الجملة 2025") |
| `tier` | Enum | ✓ | نوع القائمة (انظر أنواع الطبقات) |
| `is_default` | Boolean | ✓ | هل هي القائمة الافتراضية؟ (واحدة فقط لكل مصنع) |
| `valid_from` | Timestamp | ✗ | بداية الصلاحية (null = فوري) |
| `valid_until` | Timestamp | ✗ | نهاية الصلاحية (null = دائم) |
| `is_active` | Boolean | ✓ | حالة التفعيل |
| `metadata` | JSONB | ✗ | بيانات إضافية مرنة |
| `created_at` | Timestamp | ✓ | تاريخ الإنشاء |
| `updated_at` | Timestamp | ✓ | آخر تحديث |

### أنواع الطبقات (Tier Types)

| Tier | المعنى | الاستخدام |
|------|--------|-----------|
| `DEFAULT` | القائمة الأساسية للمصنع | إلزامية — كل مصنع لازم عنده وحدة. تُستخدم عند عدم وجود قائمة أعلى أولوية |
| `WHOLESALE` | أسعار الجملة | للتجّار المسجلين أو العلاقات التجارية |
| `RETAIL` | أسعار التجزئة | للعملاء النهائيين أو الطلبات الصغيرة |
| `PROMOTIONAL` | أسعار موسمية/ترويجية | عروض رمضان، تخفيضات، حملات مؤقتة — تتطلب `valid_from`/`valid_until` |
| `CONTRACT` | أسعار عقد خاص | أسعار متفاوض عليها مسبقاً لعلاقة تجارية محددة |

> **⚠️ تنبيه تسمية (GAP 58):** طبقة `CONTRACT` هنا هي **نوع قائمة أسعار** (Price List Tier) — تُربط بعلاقة تجارية وتُحل عند **P3 RELATIONSHIP** في سلم الأولوية (A3.3). لا تخلط بينها وبين `CONTRACT` كـ `price_source` في A3.3 الذي يعني **RelationshipCustomPrice** ويُحل عند **P1**. المطلوب: إعادة تسمية أحدهما لتجنب الالتباس (مثلاً: P1 → `CUSTOM` أو طبقة القائمة → `DEDICATED`).

> **قرار:** الكود الحالي يستخدم `factory, merchant, retail, promotional, contract`.
> التطبيع المطلوب: `factory` → `DEFAULT`, `merchant` → `WHOLESALE`, الباقي يبقى كما هو.

### قواعد القائمة الافتراضية (Default Price List)
1. كل مصنع **يجب** أن يملك قائمة واحدة بالضبط بـ `is_default = true`
2. القائمة الافتراضية دائماً من نوع `DEFAULT`
3. لا يمكن حذف القائمة الافتراضية (يجب تعيين بديل أولاً)
4. لا يمكن تعطيل القائمة الافتراضية (`is_active` = true دائماً)
5. عند إنشاء مصنع جديد → يُنشأ قائمة افتراضية فارغة تلقائياً

### ربط المنتج بقوائم الأسعار (Product ↔ Price List Binding)
- العلاقة many-to-many عبر كيان `Price` (كل صف = `price_list_id` + `product_id` + `variant_id`)
- المنتج يمكن أن يظهر في قوائم متعددة بأسعار/نطاقات مختلفة
- **إلزامي:** كل منتج نشط يجب أن يملك سعراً واحداً على الأقل في القائمة الافتراضية
- نفس المنتج في قوائم مختلفة = أسعار مختلفة حسب السياق

### الصلاحية الزمنية (Temporal Validity) — مستويان

| المستوى | الحقول | التأثير |
|---------|--------|---------|
| **مستوى القائمة** | `PriceList.valid_from` / `valid_until` | القائمة بأكملها تصبح غير فعالة خارج النطاق |
| **مستوى السعر** | `Price.valid_from` / `Price.valid_until` | سعر محدد ينتهي بينما القائمة لا تزال فعالة |

- **كلا المستويين** يجب أن يكونا صالحين عند حساب السعر
- `valid_until = NULL` → بلا انتهاء (دائم)
- القوائم الترويجية (`PROMOTIONAL`) يُنصح بتحديد `valid_from` و `valid_until` دائماً

### عمليات دورة الحياة (Lifecycle Operations)

| العملية | الوصف | القيود |
|---------|-------|--------|
| **إنشاء** | الاسم + النوع مطلوبان، التواريخ اختيارية | لا يمكن إنشاء قائمتين افتراضيتين |
| **تفعيل/تعطيل** | تبديل `is_active` | القائمة الافتراضية لا تُعطّل |
| **تعديل** | تحديث الاسم، التواريخ، البيانات الوصفية | لا يؤثر على الطلبات المؤكدة (snapshot) |
| **أرشفة** | حذف ناعم (soft-delete) | يحفظ السجل للتدقيق |
| **نسخ** | استنساخ القائمة للتعديلات الموسمية | يُنشئ قائمة جديدة بحالة `معطّلة` |

### العملة (Currency)
- تتبع الإعداد العام `S20: default_currency = SAR`
- عملة واحدة لكل منصة في المرحلة الحالية
- > ⚠️ الكود الحالي يستخدم "KWD" كقيمة افتراضية — يحتاج مواءمة مع S20

### الإعدادات (Settings)

| الإعداد | القيمة الافتراضية | الوصف |
|---------|-------------------|-------|
| `S21: max_price_lists_per_factory` | 20 | الحد الأقصى لعدد قوائم الأسعار لكل مصنع |
| `S22: require_default_price_list` | true | فرض وجود قائمة افتراضية لكل مصنع |
| `S23: allow_overlapping_promotional_dates` | false | منع تداخل تواريخ القوائم الترويجية (لتجنب الغموض) |

---

## A3.2 Range / Tier Rules ✅

### التعريف
داخل كل قائمة أسعار، يُحدَّد لكل منتج (أو variant) مجموعة من **النطاقات الكمية** — كل نطاق يربط حداً أدنى وأقصى للكمية بسعر وحدة.

### حقول كيان السعر (Price Entity)

| الحقل | النوع | مطلوب | الوصف |
|-------|-------|-------|-------|
| `id` | UUID | ✓ | معرّف فريد |
| `price_list_id` | UUID (FK) | ✓ | القائمة التابع لها |
| `product_id` | UUID (FK) | ✓ | المنتج |
| `variant_id` | UUID (FK) | ✗ | المتغير (null = ينطبق على المنتج الأساسي) |
| `price` | Decimal | ✓ | سعر الوحدة لهذا النطاق |
| `compare_at_price` | Decimal | ✗ | سعر المقارنة "قبل التخفيض" (للعرض الترويجي) |
| `cost_price` | Decimal | ✗ | سعر التكلفة (داخلي، لا يظهر للمشتري) |
| `currency` | String | ✓ | العملة — تتبع S20 (SAR) |
| `min_quantity` | Integer | ✓ | بداية النطاق (≥1) |
| `max_quantity` | Integer | ✗ | نهاية النطاق (null = ∞) |
| `valid_from` | Timestamp | ✗ | بداية صلاحية هذا السعر |
| `valid_until` | Timestamp | ✗ | نهاية صلاحية هذا السعر |
| `is_active` | Boolean | ✓ | حالة التفعيل |

**Unique constraint:** `(price_list_id, product_id, variant_id, min_quantity, valid_from)`

### قواعد التحقق الخمس (Validation Rules)

| # | القاعدة | التفصيل |
|---|---------|---------|
| R1 | **البداية من 1** | أول نطاق يجب أن يبدأ من `min_quantity = 1` |
| R2 | **لا فجوات** | كل نطاق يبدأ من `prev.max_quantity + 1` — لا توجد كمية بدون سعر |
| R3 | **لا تداخل** | نطاقان لا يمكن أن يغطيا نفس الكمية |
| R4 | **∞ فقط في الأخير** | `max_quantity = NULL` مسموح فقط للنطاق الأخير |
| R5 | **نطاق ∞ واحد فقط** | لا يمكن وجود أكثر من نطاق بـ `max_quantity = NULL` |

### سياسة اتجاه السعر
- لا يُفرض ترتيب تنازلي (ليس كل المنتجات "أرخص كلما زادت الكمية")
- بعض المنتجات لها تسعير U-shaped (كميات صغيرة عادية، متوسطة أرخص، كبيرة جداً أغلى بسبب logistics)
- **التحقق الوحيد:** النطاقات يجب أن تكون متصلة وبلا فجوات

### مثال عملي
```
المنتج: أنابيب حديد 6 متر
القائمة: الافتراضية

النطاق 1:   1–9     → 45.00 ريال/وحدة
النطاق 2:  10–49    → 42.00 ريال/وحدة
النطاق 3:  50–199   → 38.50 ريال/وحدة
النطاق 4: 200–∞     → 35.00 ريال/وحدة
```

### حالة المنتج بدون variant
- `variant_id = NULL` → السعر ينطبق على المنتج مباشرة
- إذا المنتج عنده variants → كل variant يحتاج نطاقاته الخاصة

### الإعدادات

| الإعداد | القيمة | الوصف |
|---------|--------|-------|
| `S24: max_price_ranges_per_product_per_list` | 10 | الحد الأقصى لعدد النطاقات لكل منتج في قائمة واحدة |

---

## A3.3 Pricing Priority Rules (Global, Deterministic) ✅

### المبدأ الأساسي
أولوية ثابتة حتمية (Deterministic Fixed Priority) — **أول مرشح مطابق يفوز** وليس الأرخص.

### سلم الأولوية (Priority Ladder)

| الأولوية | المصدر | الوصف | شرط التفعيل |
|----------|--------|-------|-------------|
| **P1** | `CONTRACT` — سعر عقد مخصص | `RelationshipCustomPrice` — سعر متفاوض عليه لمنتج محدد ضمن علاقة تجارية | وجود RelationshipCustomPrice نشط + صالح زمنياً + يطابق المنتج + يطابق الكمية |
| **P2** | `PROMOTIONAL` — قائمة ترويجية | قائمة أسعار من نوع PROMOTIONAL مرتبطة بالعلاقة أو عامة | القائمة نشطة + صالحة زمنياً + المنتج موجود فيها + نطاق كمية مطابق |
| **P3** | `RELATIONSHIP` — قائمة العلاقة | قائمة أسعار مرتبطة بالعلاقة التجارية (WHOLESALE/RETAIL/أخرى) | وجود علاقة نشطة + القائمة مربوطة بالعلاقة + المنتج موجود + نطاق مطابق |
| **P4** | `DEFAULT` — القائمة الافتراضية | قائمة الأسعار الافتراضية للمصنع | دائماً موجودة (S22) — الشبكة الأخيرة |

### خوارزمية الحل (Resolution Algorithm)
```
calculatePrice(productId, variantId, quantity, buyerId, sellerId):

  1. relationship = findActiveRelationship(buyerId, sellerId)

  2. IF relationship EXISTS:
     a. customPrice = findCustomPrice(relationship, product, variant, quantity)
        IF found AND valid → return (price, source="CONTRACT")

     b. promoList = findPromotionalList(sellerId, product, NOW)
        IF found AND hasMatchingRange(quantity) → return (price, source="PROMOTIONAL")

     c. relList = relationship.priceListId
        IF relList AND active AND hasProduct AND hasMatchingRange(quantity)
           → return (price, source="RELATIONSHIP")

  3. defaultList = findDefaultList(sellerId)
     IF hasProduct AND hasMatchingRange(quantity)
        → return (price, source="DEFAULT")

  4. → return ERROR: NO_PRICE_FOUND
```

### تتبع مصدر السعر (Price Source Tracking)
- كل حساب سعر يُرجع `price_source` ضمن الاستجابة
- يُخزَّن مع بند الطلب في `order_line.price_source` (مرجع A1.4)
- القيم: `CONTRACT` | `PROMOTIONAL` | `RELATIONSHIP` | `DEFAULT` | `NEGOTIATED` (من A3.6)

### حقول الاستجابة (Response Fields)

| الحقل | الوصف |
|-------|-------|
| `unit_price` | السعر المحسوب |
| `price_source` | مصدر السعر (أي مستوى أولوية فاز) |
| `price_list_id` | معرّف القائمة المستخدمة (null للعقد المخصص) |
| `relationship_id` | معرّف العلاقة (null إذا DEFAULT) |
| `selected_range_min` / `max` | النطاق الكمي المطابق |
| `is_in_range` | هل الكمية ضمن نطاق مباشر أم fallback |
| `compare_at_price` | سعر المقارنة (إن وُجد) |
| `error_code` | كود الخطأ إن فشل الحساب |

### حالة عدم وجود سعر (NO_PRICE_FOUND)
- يحدث إذا المنتج ليس له سعر في القائمة الافتراضية
- **يمنع إضافة المنتج للسلة** — لا يمكن شراء منتج بدون سعر
- يجب أن يُعرض تنبيه للبائع في لوحة التحكم: "منتج بدون سعر"

> **قرار التوافق مع الكود:** الكود الحالي يطبق P1/P3/P4 (يفتقد P2 الترويجية كطبقة منفصلة). المطلوب: إضافة فحص القوائم الترويجية بين P1 و P3.

> **قاعدة تعدد القوائم الترويجية (GAP 61):** إذا وُجدت عدة قوائم `PROMOTIONAL` نشطة وصالحة زمنياً وتحتوي نفس المنتج — القائمة ذات `created_at` الأحدث تفوز. S23 يمنع تداخل التواريخ لكن لا يمنع تغطية نفس المنتج في قوائم مختلفة.

---

## A3.4 Buyer-Seller Relationship Impact ✅

### التعريف
العلاقة التجارية (Relationship) هي رابط معتمد بين مشتري وبائع يحدد شروط التعامل بينهما، بما فيها مستوى التسعير.

### كيف تؤثر العلاقة على السعر

| الآلية | المستوى | الوصف |
|--------|---------|-------|
| **ربط قائمة أسعار** | العلاقة ← قائمة | العلاقة تحدد `price_list_id` — المشتري يرى أسعار تلك القائمة (P3 في سلم الأولوية) |
| **سعر مخصص** | العلاقة ← منتج | `RelationshipCustomPrice` — سعر خاص لمنتج محدد ضمن هذه العلاقة فقط (P1 في سلم الأولوية) |
| **لا علاقة** | افتراضي | المشتري يرى القائمة الافتراضية فقط (P4) |

### حقول كيان السعر المخصص (RelationshipCustomPrice)

| الحقل | النوع | مطلوب | الوصف |
|-------|-------|-------|-------|
| `id` | UUID | ✓ | معرّف فريد |
| `relationship_id` | UUID (FK) | ✓ | العلاقة التجارية |
| `product_id` | UUID (FK) | ✓ | المنتج |
| `variant_id` | UUID (FK) | ✗ | المتغير (null = المنتج الأساسي) |
| `custom_price` | Decimal | ✓ | السعر المخصص |
| `min_quantity` | Integer | ✓ | الحد الأدنى للكمية لتفعيل هذا السعر |
| `valid_from` | Timestamp | ✗ | بداية الصلاحية |
| `valid_until` | Timestamp | ✗ | نهاية الصلاحية (null = دائم) |
| `is_active` | Boolean | ✓ | حالة التفعيل |

### قواعد العلاقة
1. **علاقة واحدة بين كل زوج (مشتري، بائع)** — لا يمكن وجود علاقتين نشطتين بين نفس الطرفين
2. **نافذة صلاحية:** العلاقة لها `valid_from` / `valid_until` — خارج النافذة تُعامل كأنها غير موجودة
3. **ربط القائمة اختياري:** علاقة بدون `price_list_id` → لا يزال يمكن أن تحمل أسعاراً مخصصة (P1)
4. **الأسعار المخصصة تتجاوز القوائم:** حتى لو العلاقة مربوطة بقائمة WHOLESALE، السعر المخصص (P1) يتغلب عليها
5. **السعر المخصص لا يخضع لقواعد النطاقات (R1-R5):** هو سعر ثابت بحد أدنى للكمية فقط، وليس نطاقاً

### سيناريو توضيحي
```
المشتري: شركة الأمل (تاجر جملة)
البائع: مصنع الحديد المتحد

العلاقة:
  - price_list_id → "قائمة الجملة 2025" (WHOLESALE)
  - أسعار مخصصة:
    - أنابيب 6م → 33.00 ريال (min_qty=500) — أرخص من قائمة الجملة

الطلب: 500 أنبوب 6م
  → P1: customPrice(500) = 33.00 ✓ → النتيجة: 33.00, source=CONTRACT

الطلب: 50 أنبوب 6م
  → P1: customPrice(50) = min_qty 500 ✗ — لا ينطبق
  → P2: لا توجد قائمة ترويجية
  → P3: قائمة الجملة → نطاق 50-199 = 38.50 ✓ → النتيجة: 38.50, source=RELATIONSHIP
```

### انتهاء صلاحية السعر المخصص (GAP 63)
- عند انتهاء `valid_until` على `RelationshipCustomPrice` → الأولوية تسقط من P1 إلى P2/P3/P4 (السعر قد يرتفع)
- **إشعار مطلوب:** إذا كان المنتج في السلة بسعر مخصص وانتهت صلاحيته → السلة تعرض تحذير: "سعر العقد الخاص لـ [المنتج] انتهت صلاحيته. السعر الحالي: [السعر الجديد]"
- عند Checkout يُعاد الحساب تلقائياً (SP1 من A3.5) — المشتري يرى السعر الجديد قبل التأكيد

### التكامل مع A4 (Trust Engine)
- مستوى الثقة قد يؤثر على قبول/رفض إنشاء العلاقة — **deferred to future phase**. A4 does not currently define trust-gated relationship creation (see A4.1 tightening notes)
- لا يؤثر مباشرة على حساب السعر ضمن علاقة قائمة
- Pricing and discount eligibility (A3.8) is NOT affected by trust tightening in Phase X (A4.1)

---

## A3.5 Snapshot Rules (قواعد التجميد) ✅

### التعريف
التجميد (Snapshot) هو عملية نسخ السعر المحسوب وتثبيته داخل بند الطلب (`order_line`) لحظة إرسال الطلب أو قبول التفاوض، بحيث لا يتأثر بأي تغيير لاحق في قوائم الأسعار أو النطاقات أو العلاقات التجارية.

### لماذا التجميد ضروري

| بدون تجميد | المشكلة |
|------------|---------|
| المصنع يعدّل قائمة الأسعار بعد الإرسال | المشتري يُفاجأ بمبلغ مختلف عند الدفع |
| موسم ترويجي ينتهي بعد الإرسال | السعر يقفز فجأة |
| علاقة تجارية تنتهي صلاحيتها | المشتري يفقد السعر المتفق عليه |
| تتغير النطاقات الكمية | سعر الوحدة يتغير دون علم المشتري |

### نقطتا التجميد (Snapshot Points)

| # | النقطة | المحفِّز | ماذا يُجمَّد | المرجع |
|---|--------|----------|-------------|--------|
| **SP1** | إرسال الطلب (Order Submission) | المشتري يضغط "إرسال الطلب" (Checkout) | السعر المحسوب من محرك التسعير (A3.3) يُنسخ إلى `order_line.locked_price` | A1.2 — Pre-Checkout Validation |
| **SP2** | قبول التفاوض (Negotiation Agreement) | الطرفان يتفقان على سعر (AGREED) | السعر المتفاوض عليه يُخزَّن في عنصر السلة، ثم يُنقل إلى `locked_price` عند الإرسال | A1.1 — Quotation States |

### آلية التجميد عند الإرسال (SP1 — التفصيل)
```
عند checkout:

لكل عنصر في السلة:
  IF price_source = NEGOTIATED:
      locked_price = quotation.agreed_price    ← لا يُعاد الحساب
      price_source = NEGOTIATED
  ELSE:
      result = calculatePrice(product, variant, quantity, buyer, seller)
      ← calculatePrice يشمل خصم الكمية (A3.8) — النتيجة هي السعر النهائي بعد الخصم
      locked_price = result.final_unit_price    ← يُحسب الآن ويُجمَّد (بعد خصم A3.8 إن وُجد)
      price_source = result.price_source        ← CONTRACT|PROMOTIONAL|RELATIONSHIP|DEFAULT

  locked_quantity = cart_item.quantity
  line_total = locked_price × locked_quantity
```

### الحقول المُجمَّدة على بند الطلب

| الحقل | النوع | الوصف |
|-------|-------|-------|
| `locked_price` | Decimal | سعر الوحدة المُجمَّد |
| `locked_quantity` | Integer | الكمية المُجمَّدة |
| `line_total` | Decimal | `locked_price × locked_quantity` |
| `price_source` | Enum | مصدر السعر: `LISTED` \| `NEGOTIATED` (A1.4) — يُخزَّن كما هو |
| `quotation_id` | UUID/null | رابط لسجل التفاوض (إن وُجد) |

> **ملاحظة تناسق:** A1.4 يستخدم `LISTED` / `NEGOTIATED` كقيم لـ `price_source` على بند الطلب. A3.3 يُرجع مصادر أكثر تفصيلاً (`CONTRACT` / `PROMOTIONAL` / `RELATIONSHIP` / `DEFAULT`). القيم التفصيلية تُسجَّل في `order_line_audit` أو حقل إضافي `price_resolution_source` — بينما `price_source` الرئيسي يبقى LISTED أو NEGOTIATED للتوافق مع A1.
>
> **✅ (GAP 62 — تم الحل):** حقل `price_resolution_source` أُضيف في A1.4 (Price Source Tracking + Line-Level Data Fields) بقيم `CONTRACT | PROMOTIONAL | RELATIONSHIP | DEFAULT`. يُعبّأ فقط عندما `price_source = LISTED`.

### خمس قواعد للتجميد

| # | القاعدة | التفصيل |
|---|---------|---------|
| SN1 | **التجميد لحظي** | يحدث فوراً عند Checkout — لا يوجد تأخير أو حساب لاحق |
| SN2 | **لا يتأثر بتغييرات لاحقة** | بعد التجميد: تعديل القوائم، تعطيل العلاقة، انتهاء الموسم — كلها لا تؤثر على الطلب |
| SN3 | **التفاوض يتجاوز إعادة الحساب** | عنصر بـ `price_source = NEGOTIATED` لا يُعاد حسابه عند Checkout — السعر المتفاوض عليه يُنقل كما هو |
| SN4 | **التجميد نهائي** | بعد إنشاء الطلب لا يمكن تعديل `locked_price` برمجياً — التغيير الوحيد عبر التفاوض (Counter Offer من A1.1) الذي يُنشئ نسخة جديدة |
| SN5 | **الحفاظ على سجل المقارنة** | عند التجميد يُحفظ أيضاً `compare_at_price` (إن وُجد من A3.2) لعرض "كان / أصبح" في واجهة الطلب |

> **✅ GAP 66 — تم الحل:** قاعدة SN5 تفترض حفظ `compare_at_price` على بند الطلب. أُضيف الحقل في جدول A1.4 Line-Level Data Fields.

### سيناريو توضيحي
```
التوقيت: الأحد 10:00 صباحاً

المشتري: شركة الأمل
البائع: مصنع الحديد المتحد
المنتج: أنابيب حديد 6م — 200 وحدة

10:00 — المشتري يضغط Checkout
         محرك التسعير يحسب:
           P1: لا يوجد سعر عقد ✗
           P2: لا توجد قائمة ترويجية ✗
           P3: قائمة الجملة → نطاق 200–∞ = 35.00 ✓
         → locked_price = 35.00, price_source = LISTED
         → line_total = 35.00 × 200 = 7,000.00 ريال

10:30 — المصنع يعدّل قائمة الجملة:
           نطاق 200–∞ = 37.00 ريال (زيادة)

11:00 — المشتري يفتح طلبه
         → السعر لا يزال 35.00 ريال ← التجميد يحمي المشتري
```

### سيناريو التفاوض
```
المشتري تفاوض واتفق على سعر 33.00 ريال لـ 500 وحدة
← quotation.agreed_price = 33.00, quotation.state = ACTIVE

المشتري يضيف للسلة → price = 33.00, quantity = 500 (مقفلة)

عند Checkout:
  price_source = NEGOTIATED → لا يُعاد الحساب
  locked_price = 33.00 ← من الاتفاق مباشرة
  locked_quantity = 500
  quotation_id = #Q-789
  line_total = 33.00 × 500 = 16,500.00 ريال
```

### التكامل مع الأقسام الأخرى

| القسم | العلاقة |
|-------|---------|
| A1.1 | التفاوض يُنتج سعراً متفاوضاً — يُجمَّد كما هو عند Checkout (SN3) |
| A1.2 | Pre-checkout validation تُعيد حساب الأسعار المدرجة (listed) وتُجمِّدها |
| A1.4 | `locked_price`, `price_source`, `quotation_id` — الحقول المُجمَّدة على بند الطلب |
| A2 | مبلغ الدفع = مجموع `line_total` لكل البنود المعتمدة |
| A3.3 | محرك التسعير يُحسب السعر — التجميد يأخذ نسخة منه |
| A3.6 | Counter Offer يُنشئ نسخة جديدة بسعر مختلف (لا يُعدَّل التجميد الأصلي) |

> **⚠️ GAP 69 — سيناريو PRICING_ERROR:** إذا فشل محرك التسعير عند Checkout (خطأ تقني، بيانات ناقصة، أو NO_PRICE_FOUND) — قسم A1.7 يُعرّف `PRICING_ERROR` كسبب إلغاء. A3.5 يجب أن يوضح مسار التعامل:
> - إذا فشل `calculatePrice()` لعنصر واحد: يُستبعد العنصر من الطلب مع إشعار المشتري (مشابه لنقص المخزون في A1.2)
> - إذا فشل لكل العناصر: لا يُنشأ الطلب ويُعاد المشتري للسلة مع رسالة خطأ
> - **المطلوب:** توثيق مسار PRICING_ERROR رسمياً في A3.5 أو ربطه بـ A1.7

### التوافق مع الكود

| النقطة | الحالة | التفصيل |
|--------|--------|---------|
| `PricingService.calculatePrice()` | يُستدعى عند Checkout | ✅ الكود يحسب ويُرجع النتيجة — لكن التجميد يحدث في طبقة Order Service (خارج PricingService) |
| `locked_price` field | غير موجود في PricingService | ✅ صحيح — التجميد مسؤولية OrderService وليس PricingService |
| Currency "KWD" في الكود | يحتاج مواءمة | ⚠️ نفس المشكلة من A3.1 — الكود يستخدم KWD بينما S20 = SAR |
| `price_source` mapping | اختلاف القيم | ⚠️ الكود يستخدم `"custom"`, `"relationship"`, `"default"`, `"manual"` — المواصفة تستخدم `CONTRACT`, `RELATIONSHIP`, `DEFAULT`. يحتاج توحيد |

---

## A3.6 Negotiated Price Overrides (تجاوزات التفاوض) ✅

### التعريف
التجاوز التفاوضي (Negotiated Override) هو سعر يتم الاتفاق عليه بين المشتري والبائع عبر عملية تفاوض رسمية (A1.1)، ويُسمح له بالخروج عن قواعد النطاقات (R1–R5) وسلم الأولوية (P1–P4) بالكامل — لأنه اتفاق خاص بين طرفين.

### المبدأ الأساسي

| المفهوم | الوصف |
|---------|-------|
| **قوائم الأسعار** (Price Lists) | سياسة تسعير افتراضية — يطبّقها النظام تلقائياً |
| **التفاوض** (Negotiation) | اتفاق خاص (Contract Override) — يتجاوز كل السياسات الافتراضية |

> السعر المتفاوض عليه **لا يمر** بمحرك التسعير (A3.3) عند Checkout — يُنقل مباشرة من الاتفاق إلى `locked_price` (قاعدة SN3 من A3.5).

### متى يحدث التجاوز التفاوضي

التفاوض يحدث **قبل السلة** عبر مسار مستقل تماماً عن دورة حياة الطلب (A1.1):

```
1. المشتري يرسل استفسار (Inquiry) بالكمية المطلوبة + سعر مقترح (اختياري)
2. البائع يرد بعرض سعر (Quotation)
3. جولات تفاوض (Counter Offers) — حتى max_negotiation_rounds أو انتهاء المهلة
4. النتيجة:
   ├─ AGREED → عرض سعر نشط (ACTIVE) — المشتري يضيف للسلة بالسعر المتفق عليه
   ├─ EXPIRED → انتهت الجولات أو المهلة
   └─ CANCELLED → أحد الأطراف انسحب
```

### الفرق بين CONTRACT (P1) و NEGOTIATED

| الخاصية | CONTRACT (P1 — A3.4) | NEGOTIATED (A3.6) |
|---------|----------------------|-------------------|
| **المصدر** | `RelationshipCustomPrice` — سعر مُعد مسبقاً على العلاقة | تفاوض مباشر عبر Inquiry/Quotation (A1.1) |
| **التوقيت** | يُعد مسبقاً قبل أي طلب | يحدث عند رغبة المشتري بالتفاوض على منتج محدد |
| **يمر بمحرك التسعير** | نعم — P1 في سلم الأولوية | لا — يتجاوز المحرك بالكامل |
| **يخضع لقواعد النطاقات** | لا يخضع لـ R1-R5 (لكن له `min_quantity`) | لا يخضع لأي قاعدة — السعر حر تماماً |
| **التوثيق** | سجل واحد في `relationship_custom_prices` | سجل جولات كامل في `negotiation_offers` + `quotations` |
| **`price_source`** | `CONTRACT` | `NEGOTIATED` |

### قواعد التجاوز التفاوضي

| # | القاعدة | التفصيل |
|---|---------|---------|
| NE1 | **السعر حر تماماً** | يمكن أن يكون أقل أو أعلى من أي نطاق في أي قائمة — لا قيود |
| NE2 | **الكمية مقفلة** | الكمية المتفق عليها تُثبَّت — لا يمكن تعديلها في السلة (A1.2) |
| NE3 | **التوثيق إلزامي** | كل جولة تفاوض تُخزَّن كسجل مستقل في `negotiation_offers` (round_number, proposed_by, proposed_price, proposed_quantity, timestamp) |
| NE4 | **المسؤولية على الطرفين** | البائع مسؤول عن السعر الذي قبله. المشتري مسؤول عن السعر الذي وافق عليه. المنصة مسجل محايد فقط |
| NE5 | **لا إعادة حساب** | عنصر بـ `price_source = NEGOTIATED` لا يُعاد حسابه عند Checkout ولا بعده (SN3 من A3.5) |
| NE6 | **الصلاحية محدودة** | عرض السعر المتفق عليه (Quotation) صالح لمدة `quotation_valid_days` فقط — بعدها يجب إعادة التفاوض |

### هيكل بيانات التفاوض

**جدول `negotiation_offers` (سجل الجولات):**

| الحقل | النوع | الوصف |
|-------|-------|-------|
| `id` | UUID | معرّف فريد |
| `negotiation_id` | UUID (FK) | جلسة التفاوض |
| `round_number` | Integer | رقم الجولة (1, 2, 3...) |
| `proposed_by` | Enum | `BUYER` \| `SELLER` |
| `proposed_price` | Decimal | السعر المقترح في هذه الجولة |
| `proposed_quantity` | Integer | الكمية المقترحة |
| `timestamp` | Timestamp | وقت تقديم العرض |
| `status` | Enum | `PENDING` \| `ACCEPTED` \| `COUNTERED` \| `EXPIRED` |

**جدول `quotations` (الاتفاق النهائي):**

| الحقل | النوع | الوصف |
|-------|-------|-------|
| `id` | UUID | معرّف فريد |
| `negotiation_id` | UUID (FK) | جلسة التفاوض الأصلية |
| `product_id` | UUID (FK) | المنتج |
| `variant_id` | UUID (FK/null) | المتغير |
| `buyer_id` | UUID (FK) | المشتري |
| `seller_id` | UUID (FK) | البائع |
| `agreed_price` | Decimal | السعر المتفق عليه |
| `agreed_quantity` | Integer | الكمية المتفق عليها |
| `state` | Enum | `ACTIVE` \| `EXPIRED` \| `USED` |
| `valid_until` | Timestamp | تاريخ انتهاء الصلاحية (`quotation_valid_days` من لحظة AGREED) |

### ما يُسجَّل عند التجميد

| الحقل على `order_line` | القيمة | المصدر |
|------------------------|--------|--------|
| `locked_price` | السعر المتفق عليه | `quotation.agreed_price` |
| `locked_quantity` | الكمية المتفق عليها | `quotation.agreed_quantity` |
| `price_source` | `NEGOTIATED` | ثابت |
| `quotation_id` | معرّف الاتفاق | `quotation.id` |
| `line_total` | `locked_price × locked_quantity` | محسوب |

### سيناريو توضيحي — تفاوض يكسر النطاق
```
المنتج: صفائح ألمنيوم 2مم
القائمة الافتراضية:
  نطاق 1–49   → 120.00 ريال/وحدة
  نطاق 50–199  → 105.00 ريال/وحدة
  نطاق 200–∞  → 95.00 ريال/وحدة

التفاوض:
  الجولة 1: المشتري يطلب 300 وحدة بسعر 85.00 ← أقل من أي نطاق
  الجولة 2: البائع يعرض 90.00
  الجولة 3: المشتري يقبل 90.00

النتيجة:
  quotation.agreed_price = 90.00 (أقل من P4 الافتراضي = 95.00)
  quotation.agreed_quantity = 300
  quotation.state = ACTIVE

عند Checkout:
  locked_price = 90.00, price_source = NEGOTIATED
  → السعر 90.00 صالح رغم أنه أقل من أقل نطاق (95.00)
  → البائع وافق صراحةً — هو المسؤول
```

### حالة إعادة استخدام الاتفاق (Quotation Reuse)

| نتيجة الطلب | ماذا يحدث للاتفاق |
|-------------|-------------------|
| COMPLETED | يبقى `USED` (انتهى) |
| REJECTED بواسطة البائع | يعود إلى `ACTIVE` — مؤقت صلاحية جديد (`quotation_valid_days`) |
| CANCELLED (أي طرف أو النظام) | يعود إلى `ACTIVE` — مؤقت صلاحية جديد |
| EXPIRED (مهلة الدفع) | يعود إلى `ACTIVE` — مؤقت صلاحية جديد |

> المرجع: A1.1 — Quotation Reuse After Order Failure

### التكامل مع الأقسام الأخرى

| القسم | العلاقة |
|-------|---------|
| A1.1 | مسار التفاوض الكامل: Inquiry → Offers → AGREED → Quotation → Cart |
| A1.2 | السلة: عنصر بـ `price_source = NEGOTIATED` → الكمية مقفلة، السعر لا يُعاد حسابه |
| A1.4 | حقول بند الطلب: `locked_price`, `price_source = NEGOTIATED`, `quotation_id` |
| A3.3 | سلم الأولوية: التفاوض **لا يدخل** السلم — يتجاوزه بالكامل |
| A3.5 | قاعدة SN3: السعر المتفاوض عليه لا يُعاد حسابه عند Checkout |

### التوافق مع الكود

| النقطة | الحالة | التفصيل |
|--------|--------|---------|
| `PricingService` لا يعالج NEGOTIATED | ✅ صحيح | محرك التسعير لا يتدخل — التفاوض في طبقة مختلفة (Quotation/Negotiation Service) |
| `negotiation_offers` table | يحتاج تأكيد | ⚠️ يجب التحقق من وجود الجدول في الكود والتأكد من حفظ كل الجولات |
| `quotation.state` management | يحتاج تأكيد | ⚠️ منطق Reuse (إعادة الاتفاق لـ ACTIVE بعد فشل الطلب) يحتاج تحقق |
| `price_source = "NEGOTIATED"` | متوافق | ✅ A1.4 يحدد القيمة — لا تعارض |

---

## A3.7 Product Card Price Semantics (عرض السعر على بطاقة المنتج) ✅

### التعريف
بطاقة المنتج (Product Card) هي العنصر المرئي الأول الذي يعرض السعر للمشتري — سواء في صفحة الكتالوج أو نتائج البحث أو صفحة المنتج. السعر المعروض **تسويقي/إرشادي** وليس ملزماً — السعر الملزم يُحدد عند Checkout فقط (A3.5).

### المبدأ الأساسي
> **لا تُضلل المشتري.** السعر المعروض يجب أن يكون واقعياً وقابلاً للتحقيق بالنسبة للمشتري الحالي.

### ماذا يُعرض على بطاقة المنتج

| العنصر | الوصف | مثال |
|--------|-------|------|
| **"يبدأ من" (Starting From)** | أقل سعر وحدة متاح للمشتري الحالي + الكمية المطلوبة للوصول إليه | `يبدأ من 35.00 ريال (عند شراء 200+ وحدة)` |
| **سعر MOQ** | سعر الوحدة عند الحد الأدنى للطلب (أول نطاق) | `الحد الأدنى: 1 وحدة = 45.00 ريال` |
| **سعر المقارنة** (اختياري) | `compare_at_price` — السعر قبل التخفيض (للقوائم الترويجية) | `~~50.00~~ 38.50 ريال` |
| **تنبيه التفاوض** (اختياري) | إذا المنتج `negotiation_enabled = true` | `قابل للتفاوض` |

### خوارزمية حساب سعر البطاقة
```
getCardPrice(productId, variantId, viewer):

  1. تحديد القائمة المناسبة:
     IF viewer = ANONYMOUS (زائر):
         list = defaultList(sellerId)        ← القائمة الافتراضية فقط
     ELSE:
         list = resolveListByPriority(productId, variantId, viewer, sellerId)
         ← نفس خوارزمية A3.3 لكن بدون quantity (يُرجع القائمة الفائزة)

  2. جلب كل النطاقات النشطة من القائمة الفائزة:
     ranges = getActiveRanges(list, productId, variantId)

  3. حساب القيم:
     starting_from_price = MIN(range.price) across all ranges
     starting_from_qty   = range.min_quantity WHERE range.price = starting_from_price
     moq_price           = range[0].price     ← أول نطاق (min_quantity = 1)
     moq_quantity        = range[0].min_quantity

  4. الإرجاع:
     {
       starting_from_price,
       starting_from_quantity,
       moq_price,
       moq_quantity,
       compare_at_price,       ← من النطاق الفائز (إن وُجد)
       price_list_name,        ← للمعلومات الداخلية
       is_negotiable,          ← من إعدادات المنتج
       currency                ← S20 (SAR)
     }
```

### أربع قواعد لعرض السعر

| # | القاعدة | التفصيل |
|---|---------|---------|
| PC1 | **السعر مُخصَّص للمشاهد** | زائر مجهول يرى سعر القائمة الافتراضية. تاجر بعلاقة يرى سعر قائمة العلاقة. لا يوجد سعر "عام" واحد للجميع |
| PC2 | **"يبدأ من" يشترط الكمية** | السعر الأقل يجب أن يُعرض دائماً مع الكمية المطلوبة — عرض السعر بدون الكمية مُضلل |
| PC3 | **السعر إرشادي وليس ملزماً** | تغير القائمة أو انتهاء الموسم أو تعديل العلاقة بين العرض والـ Checkout = السعر يتغير. التجميد فقط عند Checkout (A3.5) |
| PC4 | **لا تعرض نطاقاً لا يمكن الوصول إليه** | إذا كان `min_order_quantity = 50` والنطاق الأرخص يبدأ من 200 — يجب عرض كليهما بوضوح حتى لا يظن المشتري أن الحد الأدنى هو 200 |
| PC5 | **سعر البطاقة قبل الخصم (GAP 60)** | سعر البطاقة يعرض سعر قوائم الأسعار فقط — **لا يشمل** خصومات الكمية (A3.8). خصم الكمية يُحسب ويُعرض في السلة/Checkout. المبرر: الخصم يعتمد على الكمية الفعلية في الطلب وليس على العرض الأولي |

### سيناريوهات العرض

**سيناريو 1 — زائر مجهول:**
```
المنتج: أنابيب حديد 6م
القائمة الافتراضية:
  1–9    → 45.00
  10–49  → 42.00
  50–199 → 38.50
  200–∞  → 35.00

العرض:
  "يبدأ من 35.00 ريال (عند شراء 200+ وحدة)"
  "الحد الأدنى: 1 وحدة = 45.00 ريال"
```

**سيناريو 2 — تاجر بعلاقة (قائمة جملة):**
```
قائمة الجملة 2025 (مرتبطة بالعلاقة):
  1–49   → 40.00
  50–199 → 36.00
  200–∞  → 32.00

العرض:
  "يبدأ من 32.00 ريال (عند شراء 200+ وحدة)"
  "الحد الأدنى: 1 وحدة = 40.00 ريال"
```

**سيناريو 3 — عرض ترويجي نشط:**
```
قائمة ترويجية (رمضان 2025):
  1–49   → 38.00   (compare_at: 45.00)
  50–∞   → 33.00   (compare_at: 38.50)

العرض:
  "يبدأ من 33.00 ريال (عند شراء 50+ وحدة)"   ~~38.50~~
  "الحد الأدنى: 1 وحدة = 38.00 ريال"          ~~45.00~~
```

**سيناريو 4 — منتج قابل للتفاوض:**
```
العرض:
  "يبدأ من 35.00 ريال (عند شراء 200+ وحدة)"
  "الحد الأدنى: 1 وحدة = 45.00 ريال"
  🏷️ "قابل للتفاوض — اطلب سعرك الخاص"
```

### حالة NO_PRICE_FOUND على البطاقة

| الحالة | العرض |
|--------|-------|
| المنتج ليس له سعر في أي قائمة | لا يظهر في الكتالوج أصلاً (مُخفي) |
| المنتج له سعر = 0 (placeholder) | لا يظهر في الكتالوج (سعر غير مكتمل) |
| المنتج له سعر لكن القائمة معطلة | لا يظهر في الكتالوج |

> **قاعدة:** المنتج يظهر في الكتالوج **فقط** إذا كان له سعر > 0 في قائمة نشطة وصالحة زمنياً.

### التكامل مع الأقسام الأخرى

| القسم | العلاقة |
|-------|---------|
| A3.2 | النطاقات (Ranges) — المصدر المباشر لقيم "يبدأ من" و MOQ |
| A3.3 | سلم الأولوية — يحدد أي قائمة يرى المشتري |
| A3.4 | العلاقة التجارية — قد تمنح المشتري قائمة بأسعار مختلفة |
| A3.5 | السعر على البطاقة إرشادي فقط — التجميد عند Checkout |
| A1.1 | المنتجات بـ `negotiation_enabled` تعرض زر "تفاوض" |
| A1.2 | السلة تعيد حساب السعر — قد يختلف عن البطاقة |

### التوافق مع الكود

| النقطة | الحالة | التفصيل |
|--------|--------|---------|
| `CatalogService.getStartingPrice()` | يحتاج تعديل | ⚠️ الكود الحالي يجلب `MIN(price)` من **كل** القوائم النشطة للمصنع — لا يأخذ بالاعتبار نوع المشاهد أو العلاقة. يجب تقييده بالقائمة المناسبة حسب المشاهد (PC1) |
| `CatalogService.getMerchantPriceInfo()` | متوافق جزئياً | ✅ يتبع سلم الأولوية (custom → relationship → default) — لكنه يُرجع سعراً واحداً لكمية محددة، وليس "يبدأ من" + MOQ |
| `getProductPricesMatrix()` | للمُدير فقط | ✅ يُرجع كل القوائم وكل النطاقات — هذا للوحة التحكم وليس لبطاقة المنتج |
| `compare_at_price` | متاح | ✅ حقل موجود على Price entity — جاهز للعرض |
| `price > 0` filter | غير مُطبَّق بالكامل | ⚠️ `getStartingPrice` يفلتر `price > 0` ✅ لكن `applyPriceListsToProduct` يُنشئ أسعار بـ `price = 0` كـ placeholder — يجب ضمان عدم ظهورها في الكتالوج |

---

## A3.8 Bulk Discount Rules (قواعد الخصم بالكمية) ✅

### التعريف
قاعدة الخصم بالكمية (Bulk Discount Rule) هي خصم إضافي يُطبَّق **بعد** حساب سعر الوحدة من محرك التسعير (A3.3). يُضاف كطبقة أخيرة فوق السعر المحسوب — سواء كان من القائمة الافتراضية أو العلاقة أو العقد المخصص.

### الموقع في سلسلة التسعير
```
خوارزمية A3.3 (P1→P2→P3→P4)
         ↓
   base_price = سعر الوحدة المحسوب
         ↓
   Bulk Discount Rules (A3.8)    ← طبقة إضافية
         ↓
   final_unit_price = base_price - discount
```

### حقول الكيان (BulkDiscountRule)

| الحقل | النوع | مطلوب | الوصف |
|-------|-------|-------|-------|
| `id` | Long | ✓ | معرّف فريد |
| `tenant_id` | Long (FK) | ✓ | المصنع المالك |
| `name` | String | ✓ | اسم وصفي (مثلاً: "خصم الكميات الكبيرة") |
| `description` | Text | ✗ | وصف تفصيلي |
| `discount_type` | Enum | ✓ | `percentage` \| `fixed` |
| `discount_value` | Decimal | ✓ | قيمة الخصم (نسبة مئوية أو مبلغ ثابت لكل وحدة) |
| `min_quantity` | Integer | ✓ | الحد الأدنى للكمية لتفعيل القاعدة |
| `max_quantity` | Integer | ✗ | الحد الأقصى (null = ∞) |
| `scope` | Enum | ✓ | نطاق التطبيق: `all` \| `factory` \| `category` \| `sector` \| `product` \| `variant` |
| `merchant_mode` | Enum | ✓ | استهداف التجار: `ALL` \| `INCLUDE` (قائمة بيضاء) \| `EXCLUDE` (قائمة سوداء) |
| `valid_from` | Timestamp | ✓ | بداية الصلاحية |
| `valid_until` | Timestamp | ✗ | نهاية الصلاحية (null = دائم) |
| `is_active` | Boolean | ✓ | حالة التفعيل |
| `priority` | Integer | ✓ | الأولوية (0 = الأعلى) — للترتيب عند وجود عدة قواعد |
| `stackable` | Boolean | ✓ | هل يمكن دمج هذا الخصم مع خصومات أخرى؟ |

### قواعد التطبيق

| # | القاعدة | التفصيل |
|---|---------|---------|
| BD1 | **أفضل خصم يفوز** | النظام يُقيّم كل القواعد المؤهلة ويختار القاعدة التي تعطي أعلى مبلغ خصم — قاعدة واحدة فقط تُطبَّق |
| BD2 | **يُطبَّق بعد سلم الأولوية** | الخصم يُحسب على `base_price` الناتج من A3.3 — لا يؤثر على اختيار القائمة |
| BD3 | **يُطبَّق حتى على CONTRACT** | أسعار العقد المخصص (P1) أيضاً تخضع لخصم الكمية إذا كانت هناك قاعدة مؤهلة |
| BD4 | **لا سعر سالب** | السعر النهائي بعد الخصم لا يمكن أن يقل عن صفر |
| BD5 | **التراكم معطّل حالياً** | رغم وجود حقل `stackable` — السلوك الحالي: قاعدة واحدة فقط (الأفضل). التراكم = مرحلة مستقبلية |
| BD6 | **لا يُطبَّق على NEGOTIATED (GAP 59)** | الأسعار المتفاوض عليها (A3.6) لا تمر بمحرك التسعير أصلاً (SN3, NE5) — لذا خصم الكمية لا يُطبَّق عليها. السعر المتفاوض هو السعر النهائي كما وافق عليه الطرفان |
| BD7 | **لا حماية لسعر التكلفة (GAP 64)** | حقل `cost_price` (A3.2) لا يُستخدم كأرضية للسعر النهائي. البائع مسؤول عن ضمان أن قواعد الخصم لا تُنزل السعر تحت التكلفة. قرار تجاري: الحماية التلقائية = مرحلة مستقبلية |

### أنواع الخصم

| النوع | الحساب | مثال |
|-------|--------|------|
| `percentage` | `base_price × quantity × (discount_value / 100)` | خصم 5% على الكميات > 500 |
| `fixed` | `discount_value × quantity` | خصم 2.00 ريال/وحدة على الكميات > 1000 |

### نطاقات التطبيق (Scope)

| Scope | المعنى |
|-------|--------|
| `all` | ينطبق على كل منتجات المصنع |
| `factory` | منتجات مصنع محدد |
| `category` | منتجات فئة محددة |
| `sector` | منتجات قطاع محدد |
| `product` | منتج بعينه |
| `variant` | variant بعينه |

### استهداف التجار (Merchant Mode)

| Mode | المعنى |
|------|--------|
| `ALL` | ينطبق على كل المشترين |
| `INCLUDE` | فقط التجار المحددين في القائمة البيضاء |
| `EXCLUDE` | كل التجار ما عدا المحددين في القائمة السوداء |

### الإعدادات

| الإعداد | القيمة | الوصف |
|---------|--------|-------|
| `S25: max_bulk_rules_per_factory` | 20 | الحد الأقصى لعدد قواعد الخصم لكل مصنع |
| `S26: allow_stackable_discounts` | false | هل يُسمح بتراكم الخصومات (مرحلة مستقبلية) |

### التوافق مع الكود

| النقطة | الحالة | التفصيل |
|--------|--------|---------|
| `BulkDiscountRule` entity | ✅ موجود | الكيان كامل مع كل الحقول المذكورة |
| Best-discount selection | ✅ متوافق | الكود يُقيّم كل القواعد ويختار الأفضل |
| Stackable logic | ⚠️ غير مُفعّل | الحقل موجود لكن الكود يطبق قاعدة واحدة فقط دائماً |
| Merchant targeting | ⚠️ جزئي | `merchantIsEligible()` موجود على Entity لكن `calculatePrice()` لا يفلتر حسب merchant_mode |
| Scope filtering | ⚠️ غير مُفعّل | `scope` موجود على Entity لكن `calculatePrice()` يجلب كل القواعد بـ `findCurrentlyValid(tenantId, now)` بدون فلترة scope |

> **✅ GAP 67 — تم الحل:** حقول تدقيق الخصم (`applied_discount_rule_id`, `bulk_discount_name`, `bulk_discount_type`, `bulk_discount_value`, `bulk_discount_amount`) أُضيفت في جدول A1.4 Line-Level Data Fields لحفظها على `order_line` عند التجميد.

---

## A3.9 Addendum — Clarifications from GAP Review ✅

### ADD-1: Manual Price List Override (admin-only)
- PricingService supports `request.priceListId` — forces a specific price list bypassing the priority ladder
- `price_source = "ADMIN_OVERRIDE"` (renamed from "manual")
- **Restricted to admin/support roles only** — RBAC enforced, never exposed to buyer/seller APIs
- Use case: debugging pricing issues, support ticket resolution
- Logged in audit trail: who used the override, when, why (requires `override_reason` field)

### ADD-2: Quantity Out-of-Range Fallback (nearest range)
- When buyer quantity falls outside defined ranges at resolution time:
  - `quantity < first_range.min_quantity` → use first range price, mark `is_in_range = false`
  - `quantity > last_range.max_quantity` → use last range price, mark `is_in_range = false`
- Response includes `error_code = "QTY_OUT_OF_RANGE"` as a warning (not a blocker)
- Rationale: in B2B, blocking a sale for slightly off quantities is impractical — but the buyer/seller should be aware
- Cart displays warning: "Quantity X is outside the defined price range [min-max]. Nearest tier price applied."
- This differs from NO_PRICE_FOUND (A3.3) which occurs when the product has **no price at all** in the resolved list

---

## A3.G — Known Gaps (GAP 47–76)

| GAP | Section | Severity | Type | Description | Status |
|-----|---------|----------|------|-------------|--------|
| 47 | A3.8 | HIGH | Missing Spec | BulkDiscountRule in code, no business spec | ✅ RESOLVED — formalized as A3.8 |
| 48 | A3.3 | MEDIUM | Mismatch | `price_source` enum values differ: code uses `"custom"/"relationship"/"default"/"manual"`, spec uses `CONTRACT/RELATIONSHIP/DEFAULT/NEGOTIATED` | OPEN — code needs enum rename migration |
| 49 | A3.9 | LOW-MED | Missing Spec | Manual price list override not in spec | ✅ RESOLVED — documented as ADD-1 (admin-only) |
| 50 | A3.3 | MEDIUM | Missing Code | P2 PROMOTIONAL layer not implemented in PricingService | OPEN — code change needed: add promo list lookup between P1 and P3 |
| 51 | A3.1 | HIGH | Mismatch | Currency "KWD" hardcoded, S20 says SAR | OPEN — code needs all "KWD" → configurable S20 value |
| 52 | A3.9 | MEDIUM | Missing Spec | Out-of-range quantity fallback behavior undocumented | ✅ RESOLVED — documented as ADD-2 (nearest range fallback) |
| 53 | A3.1 | LOW | Missing Code | S21 `max_price_lists_per_factory=20` not enforced in `createPriceList()` | OPEN — add count validation |
| 54 | A3.1 | MEDIUM | Missing Code | S23 `allow_overlapping_promotional_dates=false` not enforced | OPEN — add date overlap check for PROMOTIONAL tier |
| 55 | A3.2 | LOW | Missing Code | S24 `max_price_ranges_per_product_per_list=10` not enforced in `createPrice()` | OPEN — add count validation |
| 56 | A3.7 | HIGH | Mismatch | `getStartingPrice()` ignores viewer context — shows MIN across ALL lists | OPEN — refactor to use priority resolution per viewer |
| 57 | A3.7 | MEDIUM | Missing Code | Card price API returns single price, not "Starting From" + MOQ | OPEN — extend or create `getCardPriceInfo()` method |
| 58 | A3.1/A3.3 | MEDIUM | Spec Clarity | CONTRACT tier type (A3.1) والتسمية تتعارض مع CONTRACT price_source (A3.3 P1) — آليتان مختلفتان بنفس الاسم | ✅ RESOLVED — توضيح مُضاف في A3.1. المطلوب: إعادة تسمية أحدهما في الكود |
| 59 | A3.8/A3.6 | MEDIUM | Missing Rule | خصم الكمية لم يُستثنَ صراحةً من الأسعار المتفاوض عليها (NEGOTIATED) | ✅ RESOLVED — BD6 مُضاف: لا يُطبَّق على NEGOTIATED |
| 60 | A3.7/A3.8 | LOW | Spec Clarity | سعر البطاقة لم يحدد هل يشمل خصم الكمية أم لا | ✅ RESOLVED — PC5 مُضاف: سعر البطاقة لا يشمل خصومات الكمية |
| 61 | A3.3 | LOW | Edge Case | عدة قوائم PROMOTIONAL نشطة لنفس المنتج — لا قاعدة ترجيح | ✅ RESOLVED — قاعدة `created_at` الأحدث مُضافة في A3.3 |
| 62 | A3.5/A1.4 | MEDIUM | Cross-Doc | `price_resolution_source` مقترح في A3.5 لكنه غير مُدرج في جدول A1.4 | ✅ RESOLVED — أُضيف الحقل في A1.4 (Price Source Tracking + Line-Level Data Fields) |
| 63 | A3.4 | LOW | UX Edge Case | انتهاء صلاحية السعر المخصص بدون إشعار للمشتري/السلة | ✅ RESOLVED — قاعدة إشعار مُضافة في A3.4 |
| 64 | A3.8/A3.2 | LOW | Business Decision | لا حماية لسعر التكلفة (`cost_price`) من خصم الكمية | ✅ RESOLVED — BD7 مُضاف: الحماية التلقائية = مرحلة مستقبلية |
| | | | | **التحليل التقاطعي — Cross-Document Analysis (GAP 65–69)** | |
| 65 | A3.5 SP1 | MEDIUM | Spec Clarity | الكود الزائف SP1 لم يوضح هل `locked_price` يشمل خصم A3.8 أم لا | ✅ RESOLVED — SP1 مُحدَّث: `result.final_unit_price` بعد خصم A3.8 |
| 66 | A3.5 SN5 / A1.4 | MEDIUM | Cross-Doc | SN5 يفترض حفظ `compare_at_price` على `order_line` لكن A1.4 لا يتضمن الحقل | ✅ RESOLVED — أُضيف `compare_at_price` في جدول حقول A1.4 |
| 67 | A3.8 / A1.4 | MEDIUM | Cross-Doc | حقول تدقيق الخصم (`applied_discount_rule_id`, `bulk_discount_*`) غير مُدرجة في A1.4 رغم إرجاعها من الكود | ✅ RESOLVED — 5 حقول تدقيق خصم أُضيفت في جدول حقول A1.4 |
| 68 | A3 / A1.14 | LOW | Cross-Doc | ملخص الإعدادات في A1.14 يغطي S4–S18 فقط — لا يُشير إلى S19–S20 (A2) أو S21–S26 (A3) | ✅ RESOLVED — أُضيفت جداول S19–S20 (A2) و S21–S26 (A3) في A1.14 |
| 69 | A3.5 / A1.7 | MEDIUM | Cross-Doc | A1.7 يُعرّف `PRICING_ERROR` كسبب إلغاء لكن A3.5 لا يوضح مسار التعامل مع فشل محرك التسعير عند Checkout | ✅ RESOLVED — ملاحظة مسار التعامل مُضافة في A3.5 |
| | | | | **التحليل التقاطعي A1 ↔ A2 ↔ A3 (GAP 70–76)** | |
| 70 | A1.0 | LOW | Cross-Doc | A1.0 Related Documents لم يُشر إلى A3 | ✅ RESOLVED — صف A3 أُضيف في A1.0 مع كل المراجع التقاطعية |
| 71 | A1.2 / A3.8 | MEDIUM | Cross-Doc | فحص #1 قبل الشراء لم يذكر خصم الكمية (A3.8) | ✅ RESOLVED — أُضيف: "خصومات الكمية (A3.8) تُعاد تقييمها على الكميات الحالية" |
| 72 | A1.3 | HIGH | Cross-Doc | لا يوجد جدول حقول على مستوى الطلب في A1 (A1.4 فيه حقول بند فقط) | ✅ RESOLVED — جدول 16 حقل أُضيف في A1.3 |
| 73 | A2.2 | LOW | Cross-Doc | مرجع نقص المخزون يشير إلى A1.1 بدلا من A1.2 | ✅ RESOLVED — تم تصحيح "(A1.1)" إلى "(A1.2)" |
| 74 | A1.4 / A3.8 | MEDIUM | Cross-Doc | وصف `locked_price` غامض للمتفاوض (بعد خصم كمية؟ BD6 يمنع ذلك) | ✅ RESOLVED — توضيح: LISTED = بعد سلم الأولوية + خصم; NEGOTIATED = سعر عرض كما هو |
| 75 | A1.2 / A3.3 | MEDIUM | Cross-Doc | لا تحذير عند تغيّر السعر بين الإضافة للسلة والشراء | ✅ RESOLVED — فحص #10 أُضيف: تحذير تغيّر السعر، المشتري لازم يوافق |
| 76 | A2.2 / A1.9 | LOW | Cross-Doc | إعدادات الدفع في A2.2 لا تذكر تخفيض 50% لمهلة المتخلفين عن الدفع | ✅ RESOLVED — ملاحظة أُضيفت: عداد ≥ S15 → المهلة تُنصَّف |
