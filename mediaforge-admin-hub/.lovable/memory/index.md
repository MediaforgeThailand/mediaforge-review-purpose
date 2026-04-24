# Project Memory

## Core
MediaForge Central ERP & Admin Portal. Dark enterprise SaaS aesthetic.
Primary blue #3B82F6, dark bg. Inter font. Supabase + Stripe backend.
RBAC via user_roles table (admin/sales/user). Thai Baht (฿) pricing.
Edge functions for sensitive ops (Stripe, credits).
Do not change the auth flow unless the user explicitly requests it again.
BRIDGE_URL (legacy) must come from MAIN_BRIDGE_URL env var — never hardcode.
Phase 2: new edge fns call MAIN DB directly via MAIN_SERVICE_ROLE_KEY + ERP JWT auth guard. Old bridge being phased out.

## Memories
- [Database schema](mem://features/db-schema) — Tables: profiles, user_credits, subscription_plans, demo_links, admin_audit_logs, user_roles. grant_credits RPC.
- [Auth flow](mem://features/auth) — Email/password login, role check on login, protected routes for admin/sales only
- [Auth flow lock](mem://constraint/auth-flow-lock.md) — Keep the current auth flow unchanged unless the user explicitly approves a change
- [Bridge URL config](mem://features/bridge-url.md) — BRIDGE_URL uses MAIN_BRIDGE_URL env var, never hardcoded
- [Bridge spec](mem://reference/bridge-spec.md) — Legacy HTTP bridge endpoint, auth, action names (admin-api only, being phased out)
- [Bridge-only constraint](mem://constraint/bridge-only.md) — Legacy: applied to admin-api flow only. Phase 2 fns bypass bridge.
- [DB consolidation Phase 2](mem://features/db-consolidation.md) — New pattern: ERP edge fn → MAIN DB direct via service role + JWT guard. No admin routes on Main repo.
