import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import FlowThumbnail from "@/components/FlowThumbnail";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Loader2, Search, RefreshCw, DollarSign, Award, Eye, EyeOff,
  TrendingUp, Users, Star, Check, ArrowUpDown,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────
interface ActiveFlow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  is_official: boolean | null;
  thumbnail_url: string | null;
  selling_price: number | null;
  base_cost: number | null;
  api_cost: number | null;
  markup_multiplier: number | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
  creator: { display_name: string | null; avatar_url: string | null } | null;
  metrics: {
    total_runs: number | null;
    total_revenue: number | null;
    avg_rating: number | null;
    last_run_at: string | null;
  } | null;
  badges: string[];
}

// MAIN bridge returns { count, limit, offset, rows } where each row may use
// `profile` / `flow_metrics` / `flow_badges` instead of `creator` / `metrics` / `badges`.
interface RawListResponse {
  data: {
    total?: number;
    count?: number;
    rows: any[];
  };
}

function normalizeRow(r: any): ActiveFlow {
  const creator = r.creator ?? r.profile ?? null;
  const metrics = r.metrics ?? r.flow_metrics ?? null;
  const badgesRaw = r.badges ?? r.flow_badges ?? [];
  const badges: string[] = Array.isArray(badgesRaw)
    ? badgesRaw.map((b: any) => (typeof b === "string" ? b : b?.badge)).filter(Boolean)
    : [];
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? null,
    category: r.category ?? null,
    status: r.status,
    is_official: r.is_official ?? null,
    thumbnail_url: r.thumbnail_url ?? null,
    selling_price: r.selling_price ?? null,
    base_cost: r.base_cost ?? null,
    api_cost: r.api_cost ?? null,
    markup_multiplier: r.markup_multiplier ?? null,
    user_id: r.user_id ?? null,
    created_at: r.created_at,
    updated_at: r.updated_at,
    creator: creator
      ? {
          display_name: creator.display_name ?? null,
          avatar_url: creator.avatar_url ?? null,
        }
      : null,
    metrics: metrics
      ? {
          total_runs: metrics.total_runs ?? null,
          total_revenue: metrics.total_revenue ?? null,
          avg_rating: metrics.avg_rating ?? null,
          last_run_at: metrics.last_run_at ?? null,
        }
      : null,
    badges,
  };
}

// ── Constants ──────────────────────────────────────────────────────────
const STATUS_OPTIONS = [
  { value: "all", label: "All published" },
  { value: "approved", label: "Approved" },
  { value: "published", label: "Published" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "chat", label: "Chat / Text" },
  { value: "audio", label: "Audio" },
];

const SORT_OPTIONS = [
  { value: "updated_at:desc", label: "Last updated ↓" },
  { value: "updated_at:asc", label: "Last updated ↑" },
  { value: "created_at:desc", label: "Newest first" },
  { value: "created_at:asc", label: "Oldest first" },
];

const ALLOWED_BADGES = ["official_flow", "top_performing", "enterprise_ready"] as const;

function statusBadgeClass(status: string) {
  switch (status) {
    case "approved":
    case "published":
      return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
    case "paused":
      return "bg-amber-500/10 text-amber-500 border-amber-500/20";
    case "archived":
      return "bg-muted text-muted-foreground border-border";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function fmtNumber(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString();
}

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch { return "—"; }
}

// ── Page ───────────────────────────────────────────────────────────────
export default function ActiveFlowsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [creatorSearch, setCreatorSearch] = useState("");
  const [sortValue, setSortValue] = useState("updated_at:desc");
  const [activeFlowId, setActiveFlowId] = useState<string | null>(null);

  // ── Query ────────────────────────────────────────────────────────────
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["active-flows", statusFilter, categoryFilter, search, creatorSearch, sortValue],
    queryFn: async () => {
      const [sort, order] = sortValue.split(":");
      const publishedStatuses = ["approved", "published", "paused", "archived"];
      const requestedStatus = statusFilter === "all" ? undefined : [statusFilter];

      const res = await adminApi<RawListResponse>("list_active_flows", {
        status: requestedStatus,
        category: categoryFilter === "all" ? undefined : categoryFilter,
        flow_search: search || undefined,
        creator_search: creatorSearch || undefined,
        sort,
        order,
        limit: 100,
        offset: 0,
      });

      const raw: any = res.data ?? {};
      const normalizedRows = (raw.rows ?? []).map(normalizeRow);
      const filteredRows = statusFilter === "all"
        ? normalizedRows.filter((row: ActiveFlow) => publishedStatuses.includes(row.status))
        : normalizedRows;

      return {
        total: filteredRows.length,
        rows: filteredRows,
      };
    },
  });

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  const activeFlow = useMemo(
    () => rows.find((r) => r.id === activeFlowId) ?? null,
    [rows, activeFlowId],
  );

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">Active Flows</h1>
            <p className="text-sm text-muted-foreground">
              จัดการ flow ที่อนุมัติแล้วในตลาด — ปรับราคา, ติด badge, หรือถอดออก
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {isLoading ? "Loading…" : `${rows.length} of ${total}`}
            </span>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Search flow
              </Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Flow name…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Creator
              </Label>
              <div className="relative">
                <Users className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Creator name…"
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Status
              </Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Category
              </Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Sort
              </Label>
              <Select value={sortValue} onValueChange={setSortValue}>
                <SelectTrigger className="h-9">
                  <ArrowUpDown className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-[280px]">Flow</TableHead>
                  <TableHead>Creator</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">API Cost</TableHead>
                  <TableHead className="text-right">Selling Price</TableHead>
                  <TableHead className="text-right">Runs</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-16">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground mx-auto" />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-16 text-muted-foreground text-sm">
                      No flows match your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((flow) => {
                    const apiCost = flow.api_cost ?? flow.base_cost ?? 0;
                    const selling = flow.selling_price ?? 0;
                    return (
                      <TableRow
                        key={flow.id}
                        className="cursor-pointer hover:bg-muted/30"
                        onClick={() => setActiveFlowId(flow.id)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {flow.thumbnail_url ? (
                              <FlowThumbnail
                                url={flow.thumbnail_url}
                                alt={flow.name}
                                className="w-10 h-10 rounded-md object-cover border border-border flex-shrink-0"
                                width={80}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-md bg-muted border border-border flex-shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{flow.name}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {flow.is_official && (
                                  <Badge variant="outline" className="h-4 px-1 text-[9px] bg-primary/10 text-primary border-primary/20">
                                    Official
                                  </Badge>
                                )}
                                {flow.badges.slice(0, 2).map((b) => (
                                  <Badge key={b} variant="outline" className="h-4 px-1 text-[9px] capitalize">
                                    {b.replace(/_/g, " ")}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {flow.creator?.display_name ?? "—"}
                        </TableCell>
                        <TableCell className="text-sm capitalize text-muted-foreground">
                          {flow.category ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusBadgeClass(flow.status)}>
                            {flow.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">{fmtNumber(apiCost)}</TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold text-primary">
                          {fmtNumber(selling)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {fmtNumber(flow.metrics?.total_runs ?? 0)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {fmtNumber(flow.metrics?.total_revenue ?? 0)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {fmtDate(flow.updated_at)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      <FlowDetailDrawer
        flow={activeFlow}
        open={!!activeFlowId}
        onClose={() => setActiveFlowId(null)}
        onMutated={() => queryClient.invalidateQueries({ queryKey: ["active-flows"] })}
        actorEmail={user?.email ?? "unknown"}
      />
    </AdminLayout>
  );
}

// ── Drawer ─────────────────────────────────────────────────────────────
interface DrawerProps {
  flow: ActiveFlow | null;
  open: boolean;
  onClose: () => void;
  onMutated: () => void;
  actorEmail: string;
}

function FlowDetailDrawer({ flow, open, onClose, onMutated, actorEmail }: DrawerProps) {
  const queryClient = useQueryClient();
  const flowId = flow?.id ?? null;

  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overridePrice, setOverridePrice] = useState<number>(0);
  const [overrideReason, setOverrideReason] = useState("");
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [unpublishReason, setUnpublishReason] = useState("");
  const [baseMarkupMultiplier, setBaseMarkupMultiplier] = useState<number | null>(null);

  // Pricing snapshot for drawer. ERP override endpoint is unreliable for some flows,
  // so always fall back to the active-flow row values from MAIN.
  const { data: overrideData, isLoading: overrideLoading } = useQuery({
    queryKey: ["flow-markup-override", flowId, flow?.api_cost, flow?.base_cost, flow?.selling_price, flow?.markup_multiplier],
    queryFn: async () => {
      const res = await adminApi<any>("get_flow_markup_override", { flow_id: flowId });
      const o = res?.data ?? res ?? {};
      const fallbackApiCost = Number(flow?.api_cost ?? flow?.base_cost ?? 0) || 0;
      const fallbackSellingPrice = Number(flow?.selling_price ?? 0) || 0;
      const fallbackMarkup = Number(flow?.markup_multiplier ?? 0) || 0;
      const fetchedApiCost = Number(o?.api_cost ?? 0) || 0;
      const fetchedSellingPrice = Number(o?.selling_price ?? 0) || 0;
      const fetchedMarkup = Number(o?.markup_multiplier ?? 0) || 0;

      return {
        api_cost: fetchedApiCost > 0 ? fetchedApiCost : fallbackApiCost,
        selling_price: fetchedSellingPrice > 0 ? fetchedSellingPrice : fallbackSellingPrice,
        markup_multiplier: fetchedMarkup > 0 ? fetchedMarkup : fallbackMarkup,
        markup_multiplier_override:
          o?.markup_multiplier_override == null ? null : Number(o.markup_multiplier_override),
        default_markup_multiplier:
          o?.default_markup_multiplier == null ? null : Number(o.default_markup_multiplier),
        computed_markup_multiplier:
          o?.computed_markup_multiplier == null ? null : Number(o.computed_markup_multiplier),
      };
    },
    enabled: !!flowId && open,
  });

  // Badges — use the badges already returned by the active flows list.
  const badges = flow?.badges ?? [];

  useEffect(() => {
    if (!flowId || !overrideData) return;
    const baseMultiplier = Number(
      overrideData.default_markup_multiplier ?? flow?.markup_multiplier ?? overrideData.markup_multiplier ?? 0,
    ) || 0;
    const effectiveMultiplier = Number(
      overrideData.markup_multiplier_override ?? overrideData.computed_markup_multiplier ?? overrideData.markup_multiplier ?? flow?.markup_multiplier ?? 0,
    ) || 0;
    const currentSelling = Number(overrideData.selling_price ?? flow?.selling_price ?? 0) || 0;
    const costForComparison = Number(flow?.api_cost ?? flow?.base_cost ?? overrideData.api_cost ?? 0) || 0;
    const baseSelling = baseMultiplier > 0 && costForComparison > 0
      ? Math.ceil(costForComparison * baseMultiplier)
      : 0;

    setOverridePrice(currentSelling);
    setOverrideReason("");
    setBaseMarkupMultiplier(baseMultiplier > 0 ? baseMultiplier : null);
    setOverrideEnabled(
      overrideData.markup_multiplier_override != null || (
        baseSelling > 0 && currentSelling > 0 && Math.abs(currentSelling - baseSelling) > 0.5
      ) || (
        baseMultiplier > 0 && effectiveMultiplier > 0 && Math.abs(effectiveMultiplier - baseMultiplier) > 0.0001
      ),
    );
  }, [overrideData, flowId, flow?.api_cost, flow?.base_cost, flow?.selling_price, flow?.markup_multiplier]);

  // ── Mutations ──────────────────────────────────────────────────────
  const overrideMutation = useMutation({
    mutationFn: (vars: { selling_price: number | null; override: number | null; reason: string }) => {
      return adminApi("set_flow_markup_override", {
        flow_id: flowId,
        override: vars.override,
        selling_price: vars.selling_price,
        actor_email: actorEmail,
        reason: vars.reason || null,
      });
    },
    onSuccess: (_, vars) => {
      toast.success(
        vars.selling_price == null
          ? "Override cleared"
          : `New selling price saved (${vars.selling_price.toLocaleString()} credits)`,
      );
      queryClient.invalidateQueries({ queryKey: ["active-flows"] });
      queryClient.invalidateQueries({ queryKey: ["flow-markup-override", flowId] });
      onMutated();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const badgeMutation = useMutation({
    mutationFn: (payload: { badge: string; remove: boolean }) =>
      adminApi("manage_badge", { flow_id: flowId, ...payload }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["flow-badges", flowId] });
      toast.success(
        vars.remove
          ? `Removed ${vars.badge.replace(/_/g, " ")}`
          : `Added ${vars.badge.replace(/_/g, " ")}`,
      );
      onMutated();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const unpublishMutation = useMutation({
    mutationFn: () =>
      adminApi("unpublish_flow", { flow_id: flowId, reason: unpublishReason || "Admin unpublish" }),
    onSuccess: () => {
      toast.success("Flow unpublished");
      setConfirmUnpublish(false);
      setUnpublishReason("");
      onMutated();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // ── Save price handler ────────────────────────────────────────────
  const effectiveApiCost =
    (overrideData?.api_cost && overrideData.api_cost > 0
      ? overrideData.api_cost
      : flow?.api_cost ?? flow?.base_cost ?? 0) || 0;

  const handleSavePrice = () => {
    if (overridePrice <= 0) {
      toast.error("กรุณาระบุราคาขายที่มากกว่า 0");
      return;
    }
    if (effectiveApiCost > 0 && overridePrice < effectiveApiCost) {
      toast.error("Selling price ต้องไม่ต่ำกว่า API cost");
      return;
    }
    const multiplier = effectiveApiCost > 0 ? Number((overridePrice / effectiveApiCost).toFixed(4)) : null;
    overrideMutation.mutate({
      override: multiplier,
      selling_price: overridePrice,
      reason: overrideReason.trim(),
    });
  };

  if (!flow) return null;

  const apiCost = effectiveApiCost;
  const currentSelling = overrideData?.selling_price ?? flow.selling_price ?? 0;
  const diffPct =
    overrideEnabled && currentSelling > 0
      ? ((overridePrice - currentSelling) / currentSelling) * 100
      : 0;

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader className="space-y-3">
            <div className="flex items-start gap-3">
              {flow.thumbnail_url ? (
                <FlowThumbnail url={flow.thumbnail_url} alt={flow.name}
                  className="w-14 h-14 rounded-lg object-cover border border-border flex-shrink-0" width={112} />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-muted border border-border flex-shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-base truncate">{flow.name}</SheetTitle>
                <SheetDescription className="text-xs line-clamp-2">
                  {flow.description ?? "No description"}
                </SheetDescription>
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-muted-foreground">
                  <span>{flow.creator?.display_name ?? "Unknown"}</span>
                  <span>•</span>
                  <span className="capitalize">{flow.category ?? "—"}</span>
                  <Badge variant="outline" className={`ml-1 ${statusBadgeClass(flow.status)}`}>
                    {flow.status}
                  </Badge>
                </div>
              </div>
            </div>
          </SheetHeader>

          <div className="space-y-5 mt-6">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-2">
              <StatCard icon={TrendingUp} label="Total Runs" value={fmtNumber(flow.metrics?.total_runs ?? 0)} />
              <StatCard icon={DollarSign} label="Revenue" value={fmtNumber(flow.metrics?.total_revenue ?? 0)} />
              <StatCard icon={Star} label="Avg Rating"
                value={flow.metrics?.avg_rating ? flow.metrics.avg_rating.toFixed(1) : "—"} />
            </div>

            {/* Pricing override */}
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">Pricing Override</h3>
                </div>
                {(baseMarkupMultiplier != null && flow.markup_multiplier != null && Math.abs(flow.markup_multiplier - baseMarkupMultiplier) > 0.0001) && (
                  <Badge variant="outline" className="text-[10px]">
                    Override active
                  </Badge>
                )}
              </div>

              {overrideLoading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <p className="text-[10px] uppercase text-muted-foreground">API Cost (รวม)</p>
                      <p className="text-sm font-mono font-semibold mt-0.5">
                        {fmtNumber(apiCost)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <p className="text-[10px] uppercase text-muted-foreground">ราคาขายปัจจุบัน</p>
                      <p className="text-sm font-mono font-semibold text-primary mt-0.5">
                        {fmtNumber(currentSelling)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-2.5">
                    <div className="text-xs">
                      <p className="font-medium">Override selling price</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        ถ้าปิด ราคาจะกลับไปใช้ global multiplier
                      </p>
                    </div>
                    <Switch
                      checked={overrideEnabled}
                      onCheckedChange={(v) => {
                        setOverrideEnabled(v);
                        if (v && (!overridePrice || overridePrice < apiCost)) {
                          const suggested = baseMarkupMultiplier != null && apiCost > 0
                            ? Math.ceil(apiCost * baseMarkupMultiplier)
                            : currentSelling || apiCost;
                          setOverridePrice(suggested);
                        }
                      }}
                    />
                  </div>

                  {overrideEnabled && (
                    <div className="space-y-2.5 rounded-lg border border-border p-3 bg-muted/20">
                      <div className="space-y-1.5">
                        <Label className="text-xs">New Selling Price (credits)</Label>
                        <Input
                          type="number"
                          step={1}
                          min={apiCost}
                          value={overridePrice || ""}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            setOverridePrice(isNaN(v) ? 0 : v);
                          }}
                          className="font-mono"
                        />
                        <div className="flex justify-between text-[10px] text-muted-foreground">
                          <span>Min: {fmtNumber(apiCost)} (API cost)</span>
                          {overridePrice > 0 && currentSelling > 0 && (
                            <span className={diffPct >= 0 ? "text-emerald-500" : "text-amber-500"}>
                              {diffPct >= 0 ? "+" : ""}{diffPct.toFixed(1)}% vs ปัจจุบัน
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Reason (optional)</Label>
                        <Textarea
                          rows={2}
                          placeholder="เช่น โปรโมชั่น Q4 / ลดราคา flagship"
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                        />
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          onClick={handleSavePrice}
                          disabled={
                            overrideMutation.isPending ||
                            overridePrice < apiCost ||
                            overridePrice <= 0
                          }
                          className="flex-1"
                        >
                          {overrideMutation.isPending && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                          Save price
                        </Button>
                        {baseMarkupMultiplier != null && apiCost > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              overrideMutation.mutate({
                                override: null,
                                selling_price: null,
                                reason: "Reset to base multiplier",
                              })
                            }
                            disabled={overrideMutation.isPending}
                          >
                            Clear override
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Badges */}
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold">Badges</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALLOWED_BADGES.map((badge) => {
                  const has = badges.includes(badge);
                  return (
                    <Button
                      key={badge}
                      variant={has ? "default" : "outline"}
                      size="sm"
                      disabled={badgeMutation.isPending}
                      onClick={() => badgeMutation.mutate({ badge, remove: has })}
                      className="capitalize gap-1.5 h-8"
                    >
                      {has ? <Check className="w-3 h-3" /> : <span className="text-xs">+</span>}
                      {badge.replace(/_/g, " ")}
                    </Button>
                  );
                })}
              </div>
            </section>

            {/* Danger zone */}
            <section className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-destructive" />
                <h3 className="text-sm font-semibold text-destructive">Unpublish</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                ถอน flow นี้ออกจาก marketplace — กลับไปสถานะ submitted (creator ยังเก็บไว้ได้)
              </p>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmUnpublish(true)}
                disabled={unpublishMutation.isPending}
              >
                <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                Unpublish flow
              </Button>
            </section>
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirm unpublish */}
      <AlertDialog open={confirmUnpublish} onOpenChange={setConfirmUnpublish}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unpublish flow?</AlertDialogTitle>
            <AlertDialogDescription>
              "{flow.name}" จะถูกถอดออกจาก marketplace และกลับไปสถานะ submitted
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5 py-2">
            <Label className="text-xs">Reason (optional)</Label>
            <Textarea
              rows={2}
              placeholder="เช่น Reported quality issue"
              value={unpublishReason}
              onChange={(e) => setUnpublishReason(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => unpublishMutation.mutate()}
              disabled={unpublishMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {unpublishMutation.isPending && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              Unpublish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ── Stat card ──────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, value,
}: { icon: typeof TrendingUp; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="w-3 h-3" />
        <p className="text-[10px] uppercase tracking-wide">{label}</p>
      </div>
      <p className="text-base font-mono font-semibold mt-1">{value}</p>
    </div>
  );
}
