# C3) Trust Visibility

## C3.1 Public Seller Profile
- [ ] Overall trust score display (0-100 scale, A4.1)
- [ ] 4 sub-category dimension breakdown (RD-1 to RD-4) + RD-6 conditional (shown only when order had resolved dispute, A4.2)
- [ ] RD-5 weighted average as "seller rating" (1-5 stars, A4.2)
- [ ] Total ratings count
- [ ] Star distribution histogram (1-5 stars for RD-5)
- [ ] Paginated recent reviews with text (A4.2)
- [ ] "Under Evaluation" badge per A4.7 (S33 threshold) — shown instead of numeric score
- [ ] Minimum data threshold / under evaluation
- [ ] Seller dashboard: dimension trends, lowest dimension alert, comparison to category average, rating response status (pending/replied) (A4.2)

## C3.2 Ratings UI
- [ ] dimensions appropriate (RD-1 to RD-5 required, RD-6 conditional on dispute, A4.2)
- [ ] one rating per **order** (not per line — per A4.2 Phase X decision)
- [ ] publish then report flow
- [ ] rating submission form: 1-5 stars per dimension + optional text (S37 char limit). All RD-1 to RD-5 must be completed to submit; partial dimension submission not allowed (A4.2). If buyer cannot assess all, they skip the rating entirely
- [ ] seller reply UI: one reply per rating, S38 day window (A4.2)
- [ ] admin actions: HIDE_TEXT, INVALIDATE, REINSTATE (A4.2)

## C3.3 Complaints UI
- [ ] support vs complaint separation (auto-routing per A4.3: order selection + state determines channel)
- [ ] complaint submission form (category, description, evidence upload per A4.3)
- [ ] auto-routing display (order state determines Support Issue vs Complaint)
- [ ] complaint status tracker (A4.3 lifecycle states: OPEN/UNDER_REVIEW/VERIFIED/REJECTED/CLOSED_INSUFFICIENT)
- [ ] evidence append UI for existing complaints
- [ ] resolution display to buyer (A4.3 notifications)
- [ ] admin complaint queue UI (A4.4 investigation workflow)
- [ ] verified complaints indicator (when relevant)

## C3.4 Buyer Trust Display (seller-visible)
- [ ] Buyer trust score visible to seller during order review and negotiation (A4.1)
- [ ] "New Buyer (no history)" badge until buyer completes `min_orders_for_buyer_stable_score` (S56, default: 5) orders (A4.7)
- [ ] Buyer category breakdown: Payment reliability, Commitment, Responsiveness (A4.1)

## C3.5 Suspension & Tightening Display
- [ ] "Low Trust" badge on seller profile when score < S30 (A4.1 tightening, cosmetic only)
- [ ] WARNING/SOFT_BLOCK/TEMP_SUSPENDED status display with explanation and recovery path (A4.6)
- [ ] "Seller temporarily not accepting new orders" for SOFT_BLOCK sellers (A4.6 Level 2)
- [ ] PERMANENTLY_SUSPENDED profile message: "This seller is no longer active on InduMarket" (A4.6 Level 4)
