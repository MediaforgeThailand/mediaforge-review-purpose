import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { adminApi } from "@/lib/adminApi";
import { AdminLayout } from "@/components/AdminLayout";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, ClipboardList, ArrowRight, Inbox, Check, X, RefreshCw, EyeOff } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getResponseRows, normalizeFlowPricing, type PricingBreakdownTier } from "@/lib/flowPricing";

interface QueueFlow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  tier: string | null;
  base_cost: number | null;
  api_cost: number | null;
  selling_price: number | null;
  markup_multiplier: number | null;
  markup_multiplier_override: number | null;
  contribution_margin?: number | null;
  creator_payout?: number | null;
  pricing_category?: string | null;
  pricing_per_node?: PricingBreakdownTier[];
  pricing_warnings?: string[];
  user_id: string;
  created_at: string;
  updated_at: string;
  thumbnail_url: string | null;
  creator: { display_name: string | null; avatar_url: string | null; is_official: boolean | null } | null;
}

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "pending_all", label: "Pending (submitted + in_review)" },
  { value: "submitted", label: "Submitted" },
  { value: "in_review", label: "In review" },
  { value: "approved", label: "Approved" },
  { value: "changes_requested", label: "Changes requested" },
  { value: "rejected", label: "Rejected" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All statuses" },
];

const TIER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All tiers" },
  { value: "standard", label: "Standard" },
  { value: "pro", label: "Pro" },
  { value: "masterpiece", label: "Masterpiece" },
];

function tierBadgeClass(tier: string | null): string {
  switch (tier) {
    case "standard":
      return "bg-muted text-muted-foreground border-border";
    case "pro":
      return "bg-amber-500/15 text-amber-500 border-amber-500/30";
    case "masterpiece":
      return "bg-purple-500/15 text-purple-400 border-purple-500/30";
    default:
      return "bg-muted/50 text-muted-foreground border-border";
  }
}

export default function ReviewQueuePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("pending_all");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [unpublishTarget, setUnpublishTarget] = useState<QueueFlow | null>(null);

  const { data: flows = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ["review-queue", statusFilter, tierFilter],
    queryFn: async () => {
      const res = await adminApi<{ data: QueueFlow[] }>("list_review_queue", {
        status: statusFilter,
        tier: tierFilter === "all" ? null : tierFilter,
        include_published: statusFilter === "published" || statusFilter === "all",
      });
      return getResponseRows(res).map((flow) => ({
        ...flow,
        ...normalizeFlowPricing(flow, flow?.id),
      })) as QueueFlow[];
    },
  });

  const allSelected = useMemo(
    () => flows.length > 0 && flows.every((f) => selectedIds.has(f.id)),
    [flows, selectedIds],
  );
  const someSelected = selectedIds.size > 0 && !allSelected;

  const toggleAll = (checked: boolean) => {
    if (checked) setSelectedIds(new Set(flows.map((f) => f.id)));
    else setSelectedIds(new Set());
  };

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const bulkMutation = useMutation({
    mutationFn: async (payload: {
      flow_ids: string[];
      decision: "approved" | "rejected" | "changes_requested";
      reviewer_notes?: string;
    }) => {
      return adminApi<{ count: number; total: number; results: Array<{ flow_id: string; ok: boolean; error?: string }> }>(
        "bulk_review",
        payload,
      );
    },
    onSuccess: (data) => {
      const failed = (data?.total ?? 0) - (data?.count ?? 0);
      if (failed > 0) {
        toast.warning(`Bulk action: ${data.count}/${data.total} succeeded, ${failed} failed`);
      } else {
        toast.success(`Bulk action applied to ${data?.count ?? 0} flow${data?.count === 1 ? "" : "s"}`);
      }
      setSelectedIds(new Set());
      queryClient.invalidateQueries({ queryKey: ["review-queue"] });
    },
    onError: (err: any) => {
      toast.error(`Bulk action failed: ${err?.message ?? "unknown error"}`);
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: (flowId: string) =>
      adminApi("unpublish_flow", { flow_id: flowId, reason: "Admin unpublish" }),
    onSuccess: () => {
      toast.success("Flow unpublished");
      setUnpublishTarget(null);
      queryClient.invalidateQueries({ queryKey: ["review-queue"] });
    },
    onError: (err: any) => {
      toast.error(`Unpublish failed: ${err?.message ?? "unknown error"}`);
    },
  });

  const runBulk = (decision: "approved" | "rejected" | "changes_requested") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const verb =
      decision === "approved" ? "approve" : decision === "rejected" ? "reject" : "request changes on";
    if (!window.confirm(`${verb.charAt(0).toUpperCase() + verb.slice(1)} ${ids.length} flow${ids.length === 1 ? "" : "s"}?`)) return;
    bulkMutation.mutate({ flow_ids: ids, decision });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-foreground">Flow Review Queue</h2>
            <p className="text-xs text-muted-foreground">
              {flows.length} flow{flows.length !== 1 ? "s" : ""} matching filters
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-4 p-4 rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-1.5 min-w-[260px]">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setSelectedIds(new Set()); }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 min-w-[180px]">
            <Label className="text-xs text-muted-foreground">Tier</Label>
            <Select value={tierFilter} onValueChange={(v) => { setTierFilter(v); setSelectedIds(new Set()); }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIER_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Bulk action toolbar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-primary/30 bg-primary/5">
            <div className="flex items-center gap-3">
              <Badge variant="default" className="font-mono">{selectedIds.size}</Badge>
              <span className="text-sm text-foreground">
                flow{selectedIds.size === 1 ? "" : "s"} selected
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
                disabled={bulkMutation.isPending}
              >
                Clear
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => runBulk("changes_requested")}
                disabled={bulkMutation.isPending}
              >
                Request Changes
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => runBulk("rejected")}
                disabled={bulkMutation.isPending}
              >
                <X className="w-3.5 h-3.5" /> Bulk Reject
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => runBulk("approved")}
                disabled={bulkMutation.isPending}
              >
                {bulkMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Bulk Approve
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : flows.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
              <Inbox className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">No flows match the current filters.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[44px]">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={(c) => toggleAll(Boolean(c))}
                      aria-label="Select all"
                    />
                  </TableHead>
                  <TableHead className="text-xs font-semibold">Flow</TableHead>
                  <TableHead className="text-xs font-semibold">Creator</TableHead>
                  <TableHead className="text-xs font-semibold">Category</TableHead>
                  <TableHead className="text-xs font-semibold">Tier</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Selling Price</TableHead>
                  <TableHead className="text-xs font-semibold">Submitted</TableHead>
                  <TableHead className="text-xs font-semibold text-right w-[120px]">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {flows.map((flow) => {
                  const isSelected = selectedIds.has(flow.id);
                  return (
                    <TableRow
                      key={flow.id}
                      data-state={isSelected ? "selected" : undefined}
                      className="group cursor-pointer"
                      onClick={() => navigate(`/review-queue/${flow.id}`)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(c) => toggleOne(flow.id, Boolean(c))}
                          aria-label={`Select ${flow.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground text-sm">{flow.name}</span>
                          {flow.description && (
                            <span className="text-xs text-muted-foreground line-clamp-1 max-w-md">
                              {flow.description}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-foreground">
                            {flow.creator?.display_name ?? "Unknown"}
                          </span>
                          {flow.creator?.is_official && (
                            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                              Official
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {flow.category ?? "—"}
                      </TableCell>
                      <TableCell>
                        {flow.tier ? (
                          <Badge variant="outline" className={cn("capitalize text-xs", tierBadgeClass(flow.tier))}>
                            {flow.tier}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {flow.selling_price != null ? (
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="text-foreground font-semibold">
                              {Number(flow.selling_price).toLocaleString()}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              base {Number(flow.base_cost ?? flow.api_cost ?? 0).toLocaleString()} × {flow.markup_multiplier ?? "—"} global
                            </span>
                            {flow.markup_multiplier_override != null && (
                              <span className="text-[10px] text-primary">
                                override {flow.markup_multiplier_override}×
                              </span>
                            )}
                            {flow.pricing_per_node && flow.pricing_per_node.length > 0 && (
                              <span className="text-[10px] text-muted-foreground">
                                {flow.pricing_per_node.length} priced node{flow.pricing_per_node.length === 1 ? "" : "s"}
                              </span>
                            )}
                            {flow.pricing_warnings && flow.pricing_warnings.length > 0 && (
                              <span className="text-[10px] text-destructive">
                                {flow.pricing_warnings.length} price warning{flow.pricing_warnings.length === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(flow.updated_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {flow.status === "published" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="opacity-0 group-hover:opacity-100 transition-opacity gap-1.5 text-amber-500 hover:text-amber-500 hover:bg-amber-500/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                setUnpublishTarget(flow);
                              }}
                            >
                              <EyeOff className="w-3.5 h-3.5" /> Unpublish
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="opacity-0 group-hover:opacity-100 transition-opacity gap-1.5"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/review-queue/${flow.id}`);
                            }}
                          >
                            Review <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <AlertDialog open={!!unpublishTarget} onOpenChange={(open) => !open && setUnpublishTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unpublish this flow?</AlertDialogTitle>
            <AlertDialogDescription>
              "{unpublishTarget?.name}" will be removed from the public catalog and revert to status{" "}
              <span className="font-mono text-foreground">submitted</span>. This action is logged in the audit trail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unpublishMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (unpublishTarget) unpublishMutation.mutate(unpublishTarget.id);
              }}
              disabled={unpublishMutation.isPending}
              className="bg-amber-500 hover:bg-amber-500/90 text-white"
            >
              {unpublishMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <EyeOff className="w-4 h-4 mr-1.5" />
              )}
              Unpublish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
