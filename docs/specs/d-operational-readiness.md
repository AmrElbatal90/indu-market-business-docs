# D) Operational Readiness Audit

## D1) Monitoring & Alerts
- [ ] request logs + correlation id
- [ ] error rate dashboards
- [ ] latency monitoring
- [ ] key business metrics (orders, approvals, expiries)
- [ ] trust score distribution dashboards (A4.1)
- [ ] active suspension counts by level (A4.6)
- [ ] complaint verification SLA compliance — S41 pickup target (A4.3)
- [ ] tightening trigger frequency — how often S27-S31 thresholds are breached (A4.1)
- [ ] new seller evaluation pipeline metrics — sellers in "Under Evaluation", average time to S33 orders (A4.7)
- [ ] rating fraud detection alert rates — AG-1 blocks, AG-3 flags, rapid-fire rate limits, text similarity alerts (A4.2)

## D2) Admin & Moderation Tools
- [ ] review reported ratings (A4.2 admin actions: HIDE_TEXT, INVALIDATE, REINSTATE)
- [ ] complaint verification workflow (A4.4 investigation, evidence standards, severity tagging)
- [ ] violation creation tooling (A4.5 — admin form with type, severity, evidence links)
- [ ] suspension management (A4.6 ladder, active order handling) + audit
- [ ] complaint auto-routing configuration (A4.3 — order state determines channel)
- [ ] pattern detection alert review queue (A4.4 — serial complaints, serial complainer, category concentration)
- [ ] new seller evaluation monitoring (A4.7 — "Under Evaluation" pipeline)

## D3) Feature Flags & Rollout
- [ ] payment Y disabled by default
- [ ] staged rollout per factory
- [ ] kill switch for risky features

## D4) Legal & Policy Hooks
- [ ] terms/policies pages
- [ ] moderation guidelines (internal)

## D5) Disaster Recovery
- [ ] backups verified
- [ ] restore procedure tested
