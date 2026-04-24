import { supabase } from "@/integrations/supabase/client";

export interface AuditDiff {
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * Compute a short human-readable summary of which top-level fields changed.
 * Skips identical values; lists field names only (not values, to avoid leaking sensitive data).
 */
function computeDiffSummary(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): string | null {
  if (!before && !after) return null;
  const b = before ?? {};
  const a = after ?? {};
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  const changed: string[] = [];
  for (const k of keys) {
    if (JSON.stringify(b[k]) !== JSON.stringify(a[k])) changed.push(k);
  }
  if (changed.length === 0) return "no field changes";
  return `changed: ${changed.join(", ")}`;
}

/**
 * Write a row to admin_audit_logs (ERP DB).
 *
 * RLS allows admin/sales to insert. Best-effort: on failure we log to console
 * but never throw — UI actions must not be blocked by audit logging issues.
 *
 * Phase 2: optional `diff` parameter records before/after JSON snapshots and
 * auto-computes a `diff_summary` listing the field names that changed.
 */
export async function logAudit(
  actionType: string,
  details: Record<string, unknown> = {},
  targetEmail?: string | null,
  diff?: AuditDiff,
): Promise<void> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const adminEmail = sess?.session?.user?.email ?? "unknown";

    const row: Record<string, unknown> = {
      action_type: actionType,
      admin_email: adminEmail,
      target_email: targetEmail ?? null,
      details: {
        ...details,
        client_ts: new Date().toISOString(),
        user_agent:
          typeof navigator !== "undefined" ? navigator.userAgent : null,
      },
    };

    if (diff && (diff.before || diff.after)) {
      row.before_state = diff.before ?? null;
      row.after_state = diff.after ?? null;
      row.diff_summary = computeDiffSummary(diff.before, diff.after);
    }

    const { error } = await supabase.from("admin_audit_logs").insert(row as never);

    if (error) {
      console.warn("[audit] Failed to write log:", error.message);
    }
  } catch (e: any) {
    console.warn("[audit] Exception writing log:", e?.message);
  }
}
