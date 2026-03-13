# B4) Code Quality & Safety

## B4.1 Validation Strategy
- [ ] backend validates all (not frontend only)
- [ ] shared validators for business rules

## B4.2 Idempotency
- [ ] payment confirm idempotent
- [ ] submit order idempotent where needed

## B4.3 Error Handling
- [ ] consistent error format
- [ ] business errors vs system errors

## B4.4 Transaction Boundaries
- [ ] critical state transitions in a single transaction
- [ ] prevent partial writes

## B4.5 Test Coverage Strategy
- [ ] unit tests for engines (pricing/trust calc)
- [ ] state machine transition tests
- [ ] integration tests for key flows
