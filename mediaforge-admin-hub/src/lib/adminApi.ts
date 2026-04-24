import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) {
    throw new Error("Not authenticated — please log in again");
  }
  return token;
}

function stringifyError(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (typeof record.error === "string") return record.error;
    if (typeof record.detail === "string") return record.detail;
    if (typeof record.hint === "string") return record.hint;
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/**
 * Strict response parser.
 * Throws on:
 *   - Non-2xx HTTP status
 *   - Body { ok: false, error?: string }
 *   - Body { success: false, error?: string }
 *   - Body { error: "..." } (even with 2xx, defensive)
 */
async function parseStrict<T>(res: Response, label: string): Promise<T> {
  let data: any = null;
  let parseError: Error | null = null;

  try {
    data = await res.json();
  } catch (err) {
    parseError = err instanceof Error ? err : new Error(String(err));
  }

  if (!res.ok) {
    const msg =
      stringifyError(data?.error) ||
      stringifyError(data?.message) ||
      `HTTP Error ${res.status} ${res.statusText || ""}`.trim();
    throw new Error(`[${label}] ${msg}`);
  }

  if (parseError) {
    throw new Error(`[${label}] Invalid JSON response: ${parseError.message}`);
  }

  if (data && typeof data === "object") {
    if (data.ok === false) {
      throw new Error(
        `[${label}] ${stringifyError(data.error) || "Bridge returned ok:false"}`,
      );
    }
    if (data.success === false) {
      throw new Error(
        `[${label}] ${stringifyError(data.error) || "Bridge returned success:false"}`,
      );
    }
    if (data.error && !data.data && data.success !== true && data.ok !== true) {
      throw new Error(`[${label}] ${stringifyError(data.error)}`);
    }
  }

  return data as T;
}

/**
 * Call the admin-api edge function which proxies reads/writes to Main DB.
 * Auth is via ERP Supabase session token.
 *
 * Strict error handling: throws on HTTP failure, ok:false, or success:false.
 */
export async function adminApi<T = any>(
  action: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const token = await getAccessToken();

  const res = await fetch(`${SUPABASE_URL}/functions/v1/erp-admin-api`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_KEY,
    },
    // NOTE: action/params shape is what admin-api expects.
    // admin-api itself forwards to the bridge as { action, secret, payload }.
    body: JSON.stringify({ action, params }),
  });

  return parseStrict<T>(res, `admin-api:${action}`);
}

/**
 * Call any edge function with ERP Supabase session auth.
 * Used by SubscriptionBuilderPage for generate-stripe-link.
 *
 * Strict error handling: throws on HTTP failure, ok:false, or success:false.
 */
export async function adminFetch<T = any>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<T> {
  const token = await getAccessToken();

  const res = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_KEY,
    },
    body: JSON.stringify(body),
  });

  return parseStrict<T>(res, functionName);
}
