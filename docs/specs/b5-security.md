# B5) Security & Tenant Isolation

## B5.1 Authentication
- [ ] JWT configured correctly
- [ ] token rotation/expiry policy

## B5.2 Authorization (RBAC)
- [ ] screen+action permissions
- [ ] server-side enforcement

## B5.3 Tenant Isolation (Critical)
- [ ] كل query scoped بـ company_id/factory_id
- [ ] no data leakage endpoints

## B5.4 Data Access Scoping
- [ ] factory admin sees only his factory
- [ ] system admin boundaries defined

## B5.5 Abuse Prevention
- [ ] rate limits where needed
- [ ] audit sensitive endpoints

### Checkout Rate Limiting (from A1.2 abuse protection analysis)
- API-level rate limiting on checkout endpoint per buyer/user/IP
- Recommended limits:
  - Max 10 checkouts per 10 minutes per buyer
  - Max 50 checkouts per day per buyer
- Exceeds limit → `429 Too Many Requests` → "Checkout temporarily restricted, try again later"
- Applies to all checkout API calls, not just successful ones
- Logged for audit: `buyer_id`, `ip`, `timestamp`, `blocked_reason`
