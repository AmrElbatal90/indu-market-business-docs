# B5.P) Detailed Permissions & RBAC Matrix

> This document is a placeholder for the full permission matrix.
> It will be filled when we reach Level B discussion.
> Referenced from: A0.1 (Actors & Roles)

---

## P1) Platform Admin Permissions

### Permission Levels
- **Super Admin**: Full access to everything + system-generated dashboards & reports
- **Admin (per area)**: Execute tasks within their assigned area only

> No Supervisor layer — the system handles oversight via auto-assignment, dashboards, alerts, escalation rules, and audit logs. See A0.1 for rationale.

### Admin Areas & Functions

| Area | Screens/Functions | Who |
|------|-------------------|-----|
| Product Management | View queue, Approve, Reject, Request changes, View history | Product Admin |
| Registration | View applications, Approve, Reject, Request documents, View history | Registration Admin |
| Support | View tickets, Assign, Respond, Escalate, Close, View history | Support Admin |
| Content | Categories CRUD, Attributes CRUD, Banners CRUD, SEO settings | Content Admin |
| Trust/Moderation | View reports, Verify complaints, Issue warnings, Suspend, Unsuspend, View history | Trust/Moderation Admin |
| Finance | (Future) View payments, Resolve disputes, Refund oversight | Finance Admin |

### Auto-Assignment Rules
- New task → assigned to admin with **shortest queue** in that area
- If all admins have equal queue → round-robin
- Super Admin can manually reassign
- Task not handled within SLA → auto-escalate to another admin or alert Super Admin

---

## P2) Organization-Level Permissions (Factory / Merchant)

### Owner Permissions
- **Screen-level**: Which screens/modules the owner can access
- Controlled by: platform role defaults + Super Admin overrides

### Sub-User Permissions
- **Function-level on each screen**: For every screen the sub-user can access, define:

| Permission | Code | Description |
|-----------|------|-------------|
| Search/View | `R` | Can view/search data on this screen |
| Create | `C` | Can create new records |
| Update | `U` | Can edit existing records |
| Delete | `D` | Can delete records |

### Example Permission Matrix (to be filled)

| Screen | Owner | Accountant | Marketer | Warehouse |
|--------|-------|------------|----------|-----------|
| Dashboard | R | R | R | R |
| Products | CRUD | R | RU | R |
| Orders | CRUD | R | R | RU |
| Invoices | CRUD | CRUD | R | — |
| Inventory | CRUD | R | — | CRUD |
| Reports | R | R | R | R |
| Settings | CRUD | — | — | — |
| Users/Team | CRUD | — | — | — |

> This is an EXAMPLE. The actual matrix will be defined per business requirements.

---

## P3) Customer Permissions

| Screen | Customer |
|--------|----------|
| Browse/Search Products | R |
| Product Details | R |
| Cart / Wishlist | CRUD |
| Orders (own) | CR |
| Profile | RU |
| Support Tickets | CR |

---

## P4) Tenant Isolation Rules

- Every query MUST be scoped by `organization_id`
- Factory Admin sees only his factory's data
- Merchant Admin sees only his merchant's data
- Sub-users see only their organization's data
- Customer sees only their own data
- Platform Admins see cross-tenant data within their area scope
- Super Admin sees everything

---

## P5) Special Permission Rules

- [ ] Sub-user CANNOT have more permissions than owner
- [ ] Owner CANNOT grant permissions they don't have
- [ ] Super Admin CAN override any permission
- [ ] Deactivated user → all permissions revoked immediately
- [ ] System dashboards visible to Super Admin only
- [ ] Auto-escalation rules configurable by Super Admin
- [ ] **Permanent Suspension (A4.6 Level 4)**: Only Super Admin can approve PERMANENTLY_SUSPENDED status — Trust/Moderation Admin can recommend but cannot execute
- [ ] **Suspension appeal review**: Appeal must be reviewed by a different Trust/Moderation Admin than the one who made the original decision (A4.4)
- [ ] **Violation creation**: Only Trust/Moderation Admin (or Super Admin) can create violations (A4.5) — no auto-creation by system

---
