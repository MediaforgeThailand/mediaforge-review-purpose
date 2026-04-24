import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ── Types ─────────────────────────────────────────────────────────

export type BridgeResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface Pagination {
  limit?: number;
  offset?: number;
}

export interface DateRange {
  from?: string; // ISO
  to?: string; // ISO
}

export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "in_review"
  | "approved"
  | "rejected"
  | "needs_info";

export interface PartnerApplicationListItem {
  id: string;
  user_id: string;
  legal_first_name: string;
  legal_last_name: string;
  national_id_masked: string;
  bank_account_masked: string;
  bank_name: string;
  status: ApplicationStatus;
  submitted_at: string | null;
  created_at: string;
  follower_count: number | null;
  social_platform: string | null;
}

export interface PartnerApplicationDetail extends PartnerApplicationListItem {
  phone_e164: string;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  postal_code: string | null;
  country_code: string | null;
  bank_account_name: string;
  /** Full unmasked bank account number (sensitive — reveal on demand) */
  bank_account_no: string | null;
  /** Full unmasked national ID (sensitive — reveal on demand) */
  national_id: string | null;
  social_profile_url: string | null;
  rejection_reason: string | null;
  needs_info_message: string | null;
  signed_urls: {
    id_card_front: string | null;
    id_card_back: string | null;
    bank_book: string | null;
    selfie_with_id: string | null;
  };
}

export type PayoutStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "cancelled";

export interface PayoutRequest {
  id: string;
  partner_user_id: string;
  amount_thb: number;
  status: PayoutStatus;
  commission_ids: string[];
  bank_snapshot: Record<string, unknown>;
  requested_at: string;
  processed_at: string | null;
  proof_url: string | null;
  failure_reason: string | null;
}

export interface AffiliateAnalytics {
  total_partners: number;
  active_partners: number;
  pending_applications: number;
  total_referrals: number;
  confirmed_referrals: number;
  total_commissions_holding_thb: number;
  total_commissions_available_thb: number;
  total_commissions_paid_thb: number;
  total_payouts_pending_thb: number;
  fraud_alerts_open: number;
}

export interface ReferralRow {
  id: string;
  referrer_user_id: string;
  referred_user_id: string;
  code: string;
  code_type: string;
  attribution_status: string;
  risk_score: number;
  risk_flags: unknown[];
  created_at: string;
  confirmed_at: string | null;
}

export interface FraudAlert {
  id: string;
  type: string;
  severity: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface PartnerDetail {
  user_id: string;
  email: string | null;
  commission_rate: number;
  tier: string;
  approved_at: string;
  suspended_at: string | null;
  suspended_reason: string | null;
  lifetime_commission_thb: number;
  lifetime_paid_thb: number;
  application: PartnerApplicationDetail;
  recent_commissions: Array<{
    id: string;
    commission_amount_thb: number;
    status: string;
    created_at: string;
  }>;
}

// ── Core call ─────────────────────────────────────────────────────

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error("Not authenticated — please log in again");
  return token;
}

async function getReviewerId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data?.user?.id ?? null;
}

async function call<T>(
  action: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const token = await getAccessToken();
  const reviewer_id = await getReviewerId();
  const enrichedPayload = { reviewer_id, ...(payload ?? {}) };

  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/erp-affiliate-bridge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_KEY,
      },
      body: JSON.stringify({ action, payload: enrichedPayload }),
    });
  } catch (err: any) {
    throw new Error(`[affiliate-bridge:${action}] Network error: ${err.message}`);
  }

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg =
      body?.error ||
      body?.message ||
      `HTTP ${res.status} ${res.statusText || ""}`.trim();
    throw new Error(`[affiliate-bridge:${action}] ${msg}`);
  }

  if (body && typeof body === "object" && body.ok === false) {
    throw new Error(`[affiliate-bridge:${action}] ${body.error || "Failed"}`);
  }

  // Bridge returns { ok: true, data: ... } — unwrap data when present.
  if (body && typeof body === "object" && "data" in body) {
    return body.data as T;
  }
  return body as T;
}

// ── Typed methods (17 actions) ────────────────────────────────────

export const affiliateBridge = {
  // KYC management
  async listPartnerApplications(params: {
    status?: ApplicationStatus | "all";
    search?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    const raw = await call<any>("list_partner_applications", params);
    // Bridge may return { rows, total } or { items, total }
    const rawItems: any[] = raw?.items ?? raw?.rows ?? [];
    const items: (PartnerApplicationListItem & { _raw: any })[] = rawItems.map(
      (r) => ({
        id: r.id,
        user_id: r.user_id,
        legal_first_name: r.legal_first_name ?? "",
        legal_last_name: r.legal_last_name ?? "",
        national_id_masked: r.national_id_masked ?? r.national_id ?? "—",
        bank_account_masked: r.bank_account_masked ?? r.bank_account_no ?? "—",
        bank_name: r.bank_name ?? "",
        status: r.status,
        submitted_at: r.submitted_at ?? null,
        created_at: r.created_at,
        follower_count: r.follower_count ?? null,
        social_platform: r.social_platform ?? null,
        _raw: r,
      }),
    );
    return { items, total: raw?.total ?? items.length };
  },

  /**
   * Build a full PartnerApplicationDetail from a list row. The Main bridge's
   * `get_partner_application` action currently rejects all id variants with
   * "Missing id", but the list endpoint already returns every field we need,
   * so we hydrate the drawer directly from the row as a workaround.
   */
  detailFromListRow(r: any): PartnerApplicationDetail {
    return {
      id: r.id,
      user_id: r.user_id,
      legal_first_name: r.legal_first_name ?? "",
      legal_last_name: r.legal_last_name ?? "",
      national_id_masked: r.national_id_masked ?? r.national_id ?? "—",
      bank_account_masked: r.bank_account_masked ?? r.bank_account_no ?? "—",
      bank_name: r.bank_name ?? "",
      status: r.status,
      submitted_at: r.submitted_at ?? null,
      created_at: r.created_at,
      follower_count: r.follower_count ?? null,
      social_platform: r.social_platform ?? null,
      phone_e164: r.phone_e164 ?? "",
      address_line1: r.address_line1 ?? null,
      address_line2: r.address_line2 ?? null,
      city: r.city ?? null,
      postal_code: r.postal_code ?? null,
      country_code: r.country_code ?? null,
      bank_account_name: r.bank_account_name ?? "",
      bank_account_no: r.bank_account_no ?? r.bank_account_number ?? null,
      national_id: r.national_id ?? r.national_id_full ?? null,
      social_profile_url: r.social_profile_url ?? null,
      rejection_reason: r.rejection_reason ?? null,
      needs_info_message: r.needs_info_message ?? null,
      signed_urls: {
        id_card_front: r.id_card_front_url ?? r.signed_urls?.id_card_front ?? null,
        id_card_back: r.id_card_back_url ?? r.signed_urls?.id_card_back ?? null,
        bank_book: r.bank_book_url ?? r.signed_urls?.bank_book ?? null,
        selfie_with_id: r.selfie_with_id_url ?? r.signed_urls?.selfie_with_id ?? null,
      },
    };
  },

  async getPartnerApplication(id: string): Promise<PartnerApplicationDetail | null> {
    // Main bridge's get_partner_application currently rejects with "Missing id"
    // for every payload shape we've tried. Fall back gracefully — callers
    // (e.g. KycReviewPage) hydrate from the list row and only use this for
    // refresh, so returning null lets cached data stay visible.
    try {
      const r = await call<any>("get_partner_application", { id, application_id: id });
      const row = r?.application ?? r;
      if (!row || typeof row !== "object") return null;
      return affiliateBridge.detailFromListRow(row);
    } catch (err) {
      console.warn("[affiliateBridge] getPartnerApplication unavailable:", err);
      return null;
    }
  },

  approveApplication(id: string) {
    return call<{
      partner_user_id: string;
      affiliate_code: string;
      commission_rate: number;
    }>("approve_application", { id });
  },

  rejectApplication(id: string, reason: string) {
    return call<{ id: string; status: "rejected" }>("reject_application", {
      id,
      reason,
    });
  },

  requestMoreInfo(id: string, message: string) {
    return call<{ id: string; status: "needs_info" }>("request_more_info", {
      id,
      message,
    });
  },

  // Payout management
  listPayoutRequests(params: {
    status?: PayoutStatus | "all";
    partner_user_id?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<{ items: PayoutRequest[]; total: number }>(
      "list_payout_requests",
      params,
    );
  },

  markPayoutProcessing(id: string) {
    return call<{ id: string; status: "processing" }>(
      "mark_payout_processing",
      { id },
    );
  },

  markPayoutPaid(id: string, proof_url: string) {
    return call<{ id: string; status: "paid"; amount_thb: number }>(
      "mark_payout_paid",
      { id, proof_url },
    );
  },

  markPayoutFailed(id: string, reason: string) {
    return call<{ id: string; status: "failed" }>("mark_payout_failed", {
      id,
      reason,
    });
  },

  // Analytics
  getAffiliateAnalytics(range: DateRange = {}) {
    return call<AffiliateAnalytics>("get_affiliate_analytics", { ...range });
  },

  getPartnerDetail(user_id: string) {
    return call<PartnerDetail>("get_partner_detail", { user_id });
  },

  listAllReferrals(params: {
    attribution_status?: string;
    code_type?: string;
    min_risk_score?: number;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<{ items: ReferralRow[]; total: number }>(
      "list_all_referrals",
      params,
    );
  },

  listFraudAlerts(params: {
    severity?: string;
    resolved?: boolean;
    limit?: number;
    offset?: number;
  } = {}) {
    return call<{ items: FraudAlert[]; total: number }>(
      "list_fraud_alerts",
      params,
    );
  },

  // Admin actions on partners
  suspendPartner(user_id: string, reason: string) {
    return call<{ user_id: string; suspended_at: string }>("suspend_partner", {
      user_id,
      reason,
    });
  },

  unsuspendPartner(user_id: string) {
    return call<{ user_id: string }>("unsuspend_partner", { user_id });
  },

  adjustCommissionRate(partner_user_id: string, new_rate: number) {
    return call<{ partner_user_id: string; commission_rate: number }>(
      "adjust_commission_rate",
      { partner_user_id, new_rate },
    );
  },

  manualCommissionAdjustment(
    partner_user_id: string,
    amount_thb: number,
    reason: string,
  ) {
    return call<{ partner_user_id: string; amount_thb: number }>(
      "manual_commission_adjustment",
      { partner_user_id, amount_thb, reason },
    );
  },

  // ── Debug / E2E testing (admin only, dev/staging) ────────────────
  debugFastForwardCommissions(target_user_id: string | null) {
    return call<{
      commissions_updated: number;
      commissions_released: number;
    }>("debug_fast_forward_commissions", { target_user_id });
  },

  debugCommissionTimeline(target_user_id: string) {
    return call<{
      commissions: Array<{
        commission_id: string;
        referral_id: string;
        referred_user_email: string;
        amount_thb: number;
        state: "holding" | "available" | "paid" | "refunded";
        source: string;
        stripe_event_id: string | null;
        hold_until: string | null;
        created_at: string;
        released_at: string | null;
        paid_at: string | null;
        refunded_at: string | null;
      }>;
    }>("debug_commission_timeline", { target_user_id });
  },

  debugCreateTestReferral(partner_user_id: string, referred_email: string) {
    return call<{
      referral_id: string;
      referred_user_id: string;
    }>("debug_create_test_referral", { partner_user_id, referred_email });
  },
};

export default affiliateBridge;
