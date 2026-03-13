# AI Workflow — InduMarket Agile Delivery

## 1. Core-First Ordering

All development follows **core-first** sequencing. Core = the systems without which the platform cannot transact.

### Core Systems (build first)
| Priority | System | Why Core |
|----------|--------|----------|
| 1 | Auth & RBAC | Nothing works without identity and permissions |
| 2 | Product Catalog + Admin Approval | No transactions without products |
| 3 | Order State Machine | The central business flow |
| 4 | Pricing Engine (v1) | Orders need correct prices |
| 5 | Payment Flow (Phase X) | Orders need payment to complete |
| 6 | Inventory & Reservations | Availability protection prevents oversell |
| 7 | Cancellations & Responsibility | Business rule completeness |

### Non-Core Systems (postpone explicitly)
| System | Earliest Sprint | Justification |
|--------|----------------|---------------|
| Trust Engine & Scores | After Sprint 9 | No hard dependency on order flow |
| Ratings & Reviews | After Sprint 9 | Enhancement, not transactional |
| Complaints & Violations | After Sprint 9 | Moderation layer, not core flow |
| Suspension Ladder | After Sprint 9 | Depends on Trust Engine |
| Advanced Analytics | Backlog | Reporting, not transactional |
| Recommendations | Backlog | UX enhancement |
| Phase Y (Online Payment) | Backlog | Feature-flagged future capability |

**Rule:** If you believe a non-core feature must be built early, you MUST justify it as a hard dependency for a core flow. Document the justification in the sprint plan.

---

## 2. Vertical Slices

Every sprint delivers a **demoable end-to-end capability**. No horizontal layers. No "half features."

A vertical slice means:
- API endpoint(s) exist and work
- Database schema supports the flow
- Basic UI allows the flow to be triggered and observed
- Validation, error handling, and audit logging are in place
- The capability can be demonstrated to a stakeholder

**Anti-patterns (forbidden):**
- "We built the DB schema but no API yet"
- "The API works but there's no UI"
- "It works but we haven't added validation"
- "We'll add logging/audit next sprint"

---

## 3. Sprint Cadence

| Item | Value |
|------|-------|
| Sprint length | 2 weeks (10 working days) |
| Sprint planning | Day 1 morning |
| Daily check | Start of each session |
| Sprint review/demo | Day 10 |
| Retrospective | Day 10 (after demo) |

---

## 4. Definition of Done (per sprint)

A sprint is **DONE** only when ALL of the following are true:

- [ ] All scope items are implemented end-to-end
- [ ] PRODUCTION_CHECKLIST.md is satisfied for all new code
- [ ] Unit tests pass for business logic
- [ ] Integration tests pass for API flows
- [ ] State machine transition tests pass (if applicable)
- [ ] Relevant `.md` documentation is updated
- [ ] Relevant `.html` documentation is updated
- [ ] Sidebar navigation reflects any new pages
- [ ] SESSION_STATE.md is updated
- [ ] Sprint status in SPRINT_ROADMAP.md is updated
- [ ] No known critical bugs in delivered scope

---

## 5. Documentation Update Rules

Every sprint MUST update:
1. **SPRINT_ROADMAP.md** — Mark sprint status (DONE/IN_PROGRESS)
2. **SESSION_STATE.md** — Current state for session continuity
3. **Relevant spec .md files** — If sprint changes business rules
4. **Relevant .html files** — Keep HTML in sync with .md
5. **sidebar.js** — If new HTML pages are added

See `DOC_UPDATE_RULES.md` for detailed procedures.

---

## 6. Session Continuity

Every work session MUST:

### At session start:
1. Read `SESSION_STATE.md`
2. Identify current sprint and next actions
3. Resume work without re-explaining context

### At session end:
1. Update `SESSION_STATE.md` with:
   - What was completed
   - What remains
   - Top 3 next actions
   - Any decisions made
   - Any new risks or blockers

### Between sessions:
- `SESSION_STATE.md` is the single source of truth for resumption
- All permissions previously granted remain granted
- No re-asking for context that's documented

---

## 7. File Structure

```
business/
  docs/
    specs/                    — Flat MD specifications (source of truth)
    agile/                    — Agile workflow docs
      AI_WORKFLOW.md          — This file (process rules)
      SPRINT_ROADMAP.md       — Full sprint roadmap (live)
      SPRINT_TEMPLATE.md      — Blank sprint plan template
      SESSION_STATE.md        — Current session state (live)
      SESSION_STATE_TEMPLATE.md
      PRODUCTION_CHECKLIST.md — Production readiness checklist
      DOC_UPDATE_RULES.md     — Documentation maintenance rules
    site/                     — HTML browsable documentation
      style.css               — Theme stylesheet
      sidebar.js              — Sidebar navigation
      sprints-index.html      — Sprint roadmap overview
      sprints-detail.html     — Sprint details (S0-S9)
  _archive/                   — Old/raw files (not active)
```
