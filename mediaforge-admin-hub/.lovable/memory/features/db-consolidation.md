---
name: DB consolidation (Phase 2 — bridge ownership shifted to ERP)
description: ERP owns all bridge logic. ERP edge functions call MAIN DB directly using MAIN_SUPABASE_URL + MAIN_SERVICE_ROLE_KEY. Main repo must not host admin-only routes anymore.
type: feature
---
# Architecture (effective Phase 2 — Sprint 1)

ERP edge functions call **MAIN DB directly** via service role.
The old HTTP bridge in mediaforge.co (`MAIN_BRIDGE_URL` + `ERP_BRIDGE_SECRET`) is being phased out.

## Pattern (mandatory for all new admin actions)

```
ERP frontend (admin user, ERP Supabase JWT)
    ↓
ERP edge function (e.g. flows-bridge, dashboard-bridge)
    ↓ 1. verify ERP JWT via getClaims()
    ↓ 2. check is_admin_or_sales role in ERP user_roles
    ↓ 3. call MAIN DB via createClient(MAIN_SUPABASE_URL, MAIN_SERVICE_ROLE_KEY)
    ↓ 4. write audit log to ERP admin_audit_logs
MAIN DB (Postgres)
```

## Hard rules

1. **Auth guard mandatory** — every edge function that touches MAIN DB MUST:
   - Reject requests without `Authorization: Bearer <jwt>`
   - Validate the JWT via `supabase.auth.getClaims(token)`
   - Check `user_roles` table in ERP DB for `admin` or `sales` role
   - Reject otherwise — **never expose service role behind unauthenticated endpoints**
2. **Service role only** — never use `MAIN_SUPABASE_ANON_KEY` (does not exist as secret). Always `MAIN_SERVICE_ROLE_KEY`.
3. **No admin routes on Main repo** — mediaforge.co must not host admin-only edge functions or pages anymore. All admin work happens in ERP.
4. **Audit every mutation** — write to ERP `admin_audit_logs` with `admin_email`, `action_type`, `target_email?`, `details` jsonb.
5. **ERP-owned tables** stay in ERP DB: `user_roles`, `admin_audit_logs`, `demo_budget`, plus auth.

## Secrets in ERP (already configured)

- `MAIN_SUPABASE_URL` — Main Supabase project URL
- `MAIN_SERVICE_ROLE_KEY` — Main DB service role (never expose to frontend)
- `MAIN_BRIDGE_URL` + `ERP_BRIDGE_SECRET` — legacy bridge, used by `admin-api` only until decommission

## Migration timeline

- **Sprint 1 (now):** new edge fns `flows-bridge`, `dashboard-bridge` follow new pattern
- **Sprint 2–3:** migrate all `admin-api` actions off old bridge
- **End state:** delete `admin-api` edge fn + `MAIN_BRIDGE_URL` / `ERP_BRIDGE_SECRET` secrets, plus Main repo's bridge endpoint

## Sprint 1.1 — Main DB invariants ERP must respect

- `flows.selling_price`, `contribution_margin`, `creator_payout` are **computed by Main DB trigger** from `api_cost`, `markup_multiplier`, `performance_bonus_percent`. ERP must only write source fields — never derived ones (trigger overrides).
- `flow_badges.badge` has **no DB-level enum/check**. ERP enforces `ALLOWED_BADGES = ['featured','trending','new','staff_pick']` in edge fn. UNIQUE on (flow_id, badge) exists.
- `homepage_featured` has **no unique(section_id, flow_id)** and **no index on section_id**. ERP enforces uniqueness via select-then-insert/update inside `upsert_homepage_featured`.
- `homepage_featured.slot` (legacy text) is auto-derived from `homepage_sections.section_type` — never accept slot from client.
- `flow_metrics` is read-only from ERP (Main trigger `trg_update_flow_metrics` writes it). `avg_rating` has no writer yet — UI must render `—` when NULL (do not show 0.0).
