// Role-based access control for the admin portal.
// Routes are matched by exact path or by prefix (e.g. "/partners/" matches "/partners/123").

export type AppRole = "admin" | "sales" | "creator";

// Display labels shown in the UI. Internal role values stay as-is for DB/RLS compatibility.
export const ROLE_LABELS: Record<string, string> = {
  admin: "Super Admin",
  sales: "Sales Admin",
  creator: "Creator Admin",
};

export function roleLabel(role: string | null | undefined): string {
  if (!role) return "User";
  return ROLE_LABELS[role] ?? role;
}

// Routes accessible per role. Admin sees everything (handled in helper).
const SALES_ROUTES = [
  "/dashboard",
  "/redemption-codes",
  "/subscriptions",
  "/demo-links",
  "/sales-stats",
  "/commissions", // sales sees commission/payouts stats
];

// Admin-only debug routes — hidden in production via sidebar
export const DEBUG_ROUTES = ["/admin/affiliate/debug"];

const CREATOR_ROUTES = [
  "/dashboard",
  "/review-queue",
  "/review-queue/", // detail pages
  "/active-flows",
];

export function rolesAllowedRoutes(role: string | null | undefined): string[] | "all" {
  if (role === "admin") return "all";
  if (role === "sales") return SALES_ROUTES;
  if (role === "creator") return CREATOR_ROUTES;
  return [];
}

export function canAccessRoute(role: string | null | undefined, pathname: string): boolean {
  const allowed = rolesAllowedRoutes(role);
  if (allowed === "all") return true;
  return allowed.some((r) => (r.endsWith("/") ? pathname.startsWith(r) : pathname === r));
}

export function defaultLandingForRole(role: string | null | undefined): string {
  if (role === "creator") return "/review-queue";
  if (role === "sales") return "/sales-stats";
  return "/dashboard";
}
