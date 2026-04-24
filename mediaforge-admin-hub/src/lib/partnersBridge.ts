import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ── Types ─────────────────────────────────────────────────────────

export type PartnerListStatus = "all" | "active" | "suspended";

export interface PartnerListItem {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
  tier: string;
  commission_rate: number;
  lifetime_commission_thb: number;
  lifetime_paid_thb: number;
  suspended_at: string | null;
  suspended_reason: string | null;
  approved_at: string | null;
  created_at: string;
  referrals_total: number;
  referrals_paying: number;
}

export interface PartnerListResponse {
  items: PartnerListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface PartnerStats {
  lifetime_commission_thb: number;
  lifetime_paid_thb: number;
  total_referrals: number;
  paying_referrals: number;
  conversion_rate: number;
}

export interface CommissionEvent {
  id: string;
  partner_user_id: string;
  referred_user_id: string | null;
  referred_display_name: string | null;
  referred_email: string | null;
  stripe_payment_intent_id: string | null;
  gross_amount_thb: number;
  net_amount_thb: number;
  commission_amount_thb: number;
  commission_rate: number;
  billing_cycle: string | null;
  cycle_index: number | null;
  status: string;
  hold_until: string | null;
  available_at: string | null;
  paid_at: string | null;
  created_at: string;
  reversed_at: string | null;
}

export interface Referral {
  id: string;
  referrer_user_id: string;
  referred_user_id: string;
  referred_display_name: string | null;
  referred_email: string | null;
  code_id: string | null;
  code_type: string | null;
  attribution_status: string;
  risk_score: number | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface PayoutRequest {
  id: string;
  partner_user_id: string;
  amount_thb: number;
  status: string;
  bank_reference: string | null;
  proof_url: string | null;
  failure_reason: string | null;
  rejection_reason: string | null;
  requested_at: string;
  processed_at: string | null;
  approved_at: string | null;
}

export interface FraudFlag {
  id: string;
  partner_id: string;
  kind: string;
  severity: string;
  status: string;
  details: Record<string, unknown> | null;
  action_taken: string | null;
  actioned_at: string | null;
  created_at: string;
}

export interface PartnerDetail {
  partner: {
    user_id: string;
    display_name: string | null;
    avatar_url: string | null;
    email: string | null;
    tier: string;
    commission_rate: number;
    lifetime_commission_thb: number;
    lifetime_paid_thb: number;
    suspended_at: string | null;
    suspended_reason: string | null;
    approved_at: string | null;
    created_at: string;
  };
  stats: PartnerStats;
  commission_events: CommissionEvent[];
  referrals: Referral[];
  payouts: PayoutRequest[];
  fraud_flags: FraudFlag[];
}

// ── Core call ─────────────────────────────────────────────────────

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error("Not authenticated — please log in again");
  return token;
}

async function call<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
  const token = await getAccessToken();

  const res = await fetch(`${SUPABASE_URL}/functions/v1/erp-affiliate-bridge`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_KEY,
    },
    body: JSON.stringify({ action, payload: payload ?? {} }),
  });

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      body?.error || body?.message || `HTTP ${res.status} ${res.statusText || ""}`.trim();
    throw new Error(`[partners-bridge:${action}] ${msg}`);
  }

  if (body && typeof body === "object" && body.ok === false) {
    throw new Error(`[partners-bridge:${action}] ${body.error || "Failed"}`);
  }

  if (body && typeof body === "object" && "data" in body) return body.data as T;
  return body as T;
}

// ── Payout types ─────────────────────────────────────────────────

export type PayoutStatus = "all" | "pending" | "approved" | "paid" | "rejected";

export interface PayoutListItem {
  id: string;
  partner_user_id: string;
  partner_display_name: string | null;
  partner_email: string | null;
  amount_thb: number;
  status: string;
  requested_at: string;
  approved_at: string | null;
  paid_at: string | null;
  bank_reference: string | null;
  rejection_reason: string | null;
  bank_name: string | null;
  account_last4: string | null;
}

export interface PayoutListResponse {
  items: PayoutListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface PayoutDetail {
  payout: {
    id: string;
    partner_user_id: string;
    partner_display_name: string | null;
    partner_email: string | null;
    amount_thb: number;
    status: string;
    bank_reference: string | null;
    rejection_reason: string | null;
    requested_at: string;
    approved_at: string | null;
    approved_by: string | null;
    paid_at: string | null;
    paid_by: string | null;
    bank_snapshot: Record<string, any> | null;
  };
  commission_events: (CommissionEvent & {
    referred_display_name: string | null;
    referred_email: string | null;
  })[];
  commission_events_total: number;
}

export interface PayoutExportResponse {
  csv: string;
  row_count: number;
  skipped_count: number;
  skipped: { id: string; reason: string; bank_name: string | null }[];
  generated_at: string;
}

// ── Fraud types ──────────────────────────────────────────────────

export type FraudStatus = "all" | "open" | "investigating" | "dismissed" | "actioned";
export type FraudSeverity = "all" | "low" | "medium" | "high" | "critical";

export interface FraudFlagListItem {
  id: string;
  partner_id: string;
  partner_display_name: string | null;
  partner_email: string | null;
  kind: string;
  severity: string;
  status: string;
  details: Record<string, unknown>;
  action_taken: string | null;
  actioned_at: string | null;
  created_at: string;
}

export interface FraudFlagListResponse {
  items: FraudFlagListItem[];
  total: number;
  limit: number;
  offset: number;
  counts: { open: number; critical: number; high: number; medium: number; low: number };
}

export interface FraudFlagDetail {
  flag: FraudFlag & { details: Record<string, unknown> | null };
  partner: (PartnerDetail["partner"] & Record<string, any>) | null;
  commission_events: (CommissionEvent & {
    referred_display_name: string | null;
    referred_email: string | null;
  })[];
  referrals: Referral[];
  window: { since: string; until: string };
}

// ── Commission log types ─────────────────────────────────────────

export type CommissionStatus = "all" | "holding" | "released" | "paid" | "reversed";

export interface CommissionLogItem {
  id: string;
  partner_user_id: string;
  partner_display_name: string | null;
  partner_email: string | null;
  referred_user_id: string | null;
  referred_display_name: string | null;
  referred_email: string | null;
  stripe_payment_intent_id: string | null;
  gross_amount_thb: number;
  net_amount_thb: number;
  commission_amount_thb: number;
  commission_rate: number;
  billing_cycle: string | null;
  cycle_index: number | null;
  status: string;
  hold_until: string | null;
  available_at: string | null;
  paid_at: string | null;
  reversed_at: string | null;
  created_at: string;
}

export interface CommissionLogResponse {
  items: CommissionLogItem[];
  total: number;
  limit: number;
  offset: number;
  totals: Record<string, { count: number; amount_thb: number }>;
}

// ── Typed methods ─────────────────────────────────────────────────

export const partnersBridge = {
  listPartners(params: {
    status?: PartnerListStatus;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<PartnerListResponse>("list_partners", params);
  },

  getPartnerDetail(user_id: string) {
    return call<PartnerDetail>("get_partner_detail", { user_id });
  },

  listPayouts(params: { status?: PayoutStatus; limit?: number; offset?: number } = {}) {
    return call<PayoutListResponse>("list_payouts", params);
  },

  getPayoutDetail(id: string) {
    return call<PayoutDetail>("get_payout_detail", { id });
  },

  exportApprovedPayouts() {
    return call<PayoutExportResponse>("export_approved_payouts");
  },

  listFraudFlags(params: {
    status?: FraudStatus;
    severity?: FraudSeverity;
    kind?: string;
    since?: string;
    until?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<FraudFlagListResponse>("list_fraud_flags", params);
  },

  getFraudFlagDetail(id: string) {
    return call<FraudFlagDetail>("get_fraud_flag_detail", { id });
  },

  markFraudInvestigating(id: string) {
    return call<FraudFlag>("mark_fraud_investigating", { id });
  },

  dismissFraudFlag(id: string, reason: string) {
    return call<FraudFlag>("dismiss_fraud_flag", { id, reason });
  },

  listCommissionEvents(params: {
    status?: CommissionStatus;
    partner_user_id?: string;
    since?: string;
    until?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<CommissionLogResponse>("list_commission_events", params);
  },
};

export default partnersBridge;
