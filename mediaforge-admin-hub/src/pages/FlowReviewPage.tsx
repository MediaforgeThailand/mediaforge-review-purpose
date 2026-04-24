import { useState, useMemo, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft, Loader2, Check, X, Edit3, Star, DollarSign, RotateCcw, Save, Award,
} from "lucide-react";
import { normalizeFlowPricing, type PricingBreakdownTier } from "@/lib/flowPricing";
import { FlowSettingsView } from "@/components/flow-review/FlowSettingsView";

interface FlowDetail {
  flow: {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
    status: string;
    base_cost: number | null;
    api_cost: number | null;
    thumbnail_url: string | null;
    user_id: string;
    created_at: string;
    updated_at?: string | null;
    current_version?: number | null;
    is_official?: boolean | null;
    settings?: Record<string, any> | null;
    tags?: string[] | null;
    categories?: string[] | null;
    keywords?: string[] | null;
    format_tags?: string[] | null;
    industry_tags?: string[] | null;
    use_case_tags?: string[] | null;
  };
  nodes: Array<{ id: string; node_type: string; sort_order: number }>;
  reviews: Array<{ id: string; decision: string; total_score: number; created_at: string }>;
  creator: { display_name: string | null; avatar_url: string | null; is_official: boolean | null; company?: string | null } | null;
}

const RUBRIC_FIELDS = [
  { key: "output_quality", label: "Output Quality", description: "Visual / textual quality of the result" },
  { key: "consistency", label: "Consistency", description: "Reliability across multiple runs" },
  { key: "commercial_usability", label: "Commercial Usability", description: "Fit for client / commercial work" },
  { key: "originality", label: "Originality", description: "Unique angle or creative input" },
  { key: "efficiency", label: "Efficiency", description: "Cost vs output ratio" },
  { key: "workflow_clarity", label: "Workflow Clarity", description: "Clean structure, readable nodes" },
  { key: "safety", label: "Safety", description: "No NSFW / IP / policy violations" },
] as const;

type RubricKey = typeof RUBRIC_FIELDS[number]["key"];
type Scores = Record<RubricKey, number>;

const defaultScores: Scores = {
  output_quality: 7,
  consistency: 7,
  commercial_usability: 7,
  originality: 7,
  efficiency: 7,
  workflow_clarity: 7,
  safety: 10,
};

interface FlowOverrideData {
  flow_id: string;
  name: string;
  markup_multiplier: number;
  markup_multiplier_override: number | null;
  selling_price: number;
  api_cost: number;
  /** Per-feature breakdown rows, if Main DB provides them */
  breakdown?: PricingBreakdownTier[];
}

export default function FlowReviewPage() {
  const { flowId } = useParams<{ flowId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [scores, setScores] = useState<Scores>(defaultScores);
  const [reviewerNotes, setReviewerNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [pendingDecision, setPendingDecision] = useState<string | null>(null);

  /* ── Pricing override local state (price-based) ── */
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overridePrice, setOverridePrice] = useState<number>(0);
  const [overrideReason, setOverrideReason] = useState("");
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["flow-review", flowId],
    queryFn: async () => {
      const res = await adminApi<FlowDetail>("get_flow_for_review", { flow_id: flowId });
      return res;
    },
    enabled: !!flowId,
  });

  const { data: overrideData, isLoading: overrideLoading } = useQuery({
    queryKey: ["flow-markup-override", flowId],
    queryFn: async () => {
      const res = await adminApi<any>("get_flow_markup_override", { flow_id: flowId });
      const o = res?.data ?? res;
      const pricing = normalizeFlowPricing(o, flowId!);
      return {
        flow_id: pricing.flow_id ?? flowId!,
        name: o?.name ?? "",
        markup_multiplier: pricing.markup_multiplier ?? 0,
        markup_multiplier_override: pricing.markup_multiplier_override,
        selling_price: pricing.selling_price,
        api_cost: pricing.api_cost,
        breakdown: pricing.pricing_per_node,
      } as FlowOverrideData;
    },
    enabled: !!flowId,
  });

  /* ── Flow badges ── */
  const { data: badges = [] } = useQuery({
    queryKey: ["flow-badges", flowId],
    queryFn: async () => {
      const res = await adminApi<{ data: Array<{ badge: string }> }>("list_flow_badges", { flow_id: flowId });
      return (res.data ?? []).map((b) => b.badge);
    },
    enabled: !!flowId,
  });

  const badgeMutation = useMutation({
    mutationFn: (payload: { badge: string; remove: boolean }) =>
      adminApi("manage_badge", { flow_id: flowId, ...payload }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["flow-badges", flowId] });
      toast.success(vars.remove ? `Removed badge: ${vars.badge.replace(/_/g, " ")}` : `Added badge: ${vars.badge.replace(/_/g, " ")}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  useEffect(() => {
    if (overrideData) {
      const hasOverride = overrideData.markup_multiplier_override != null;
      setOverrideEnabled(hasOverride);
      // Initialize price field with current effective selling price
      setOverridePrice(overrideData.selling_price || 0);
    }
  }, [overrideData]);

  const overrideMutation = useMutation({
    mutationFn: (vars: { override: number | null; reason: string }) =>
      adminApi("set_flow_markup_override", {
        flow_id: flowId,
        override: vars.override,
        actor_email: user?.email ?? "unknown",
        reason: vars.reason || null,
      }),
    onSuccess: (_, vars) => {
      toast.success(vars.override == null ? "Override cleared — back to global default" : `Override set to ${vars.override}×`);
      setOverrideReason("");
      setShowClearConfirm(false);
      queryClient.invalidateQueries({ queryKey: ["flow-markup-override", flowId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const totalScore = useMemo(
    () => RUBRIC_FIELDS.reduce((sum, f) => sum + (scores[f.key] ?? 0), 0),
    [scores],
  );

  const submitMutation = useMutation({
    mutationFn: (decision: string) => {
      // Only forward api_cost when we have a real positive number.
      // Sending 0 would force MAIN to recompute selling_price as 0.
      const rawApiCost = data?.flow.api_cost ?? data?.flow.base_cost;
      const payload: Record<string, unknown> = {
        flow_id: flowId,
        decision,
        reviewer_notes: reviewerNotes || null,
        internal_notes: internalNotes || null,
        ...scores,
      };
      if (typeof rawApiCost === "number" && rawApiCost > 0) {
        payload.api_cost = rawApiCost;
      }
      // Forward selling_price when admin enabled override + valid price.
      // MAIN will use it as the final price and back-calculate margin/payout
      // (instead of recomputing from api_cost × multiplier).
      if (overrideEnabled && overridePrice > 0) {
        payload.selling_price = overridePrice;
      }
      return adminApi("submit_review", payload);
    },
    onMutate: (decision) => setPendingDecision(decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["review-queue"] });
      queryClient.invalidateQueries({ queryKey: ["flow-review", flowId] });
      toast.success("Review submitted");
      navigate("/review-queue");
    },
    onError: (err: Error) => {
      toast.error(err.message);
      setPendingDecision(null);
    },
    onSettled: () => setPendingDecision(null),
  });

  const handleSubmit = (decision: "approved" | "rejected" | "changes_requested") => {
    if (decision !== "approved" && !reviewerNotes.trim()) {
      toast.error("Reviewer notes required for reject / changes requested");
      return;
    }
    submitMutation.mutate(decision);
  };

  if (isLoading || !data) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center p-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </AdminLayout>
    );
  }

  const flow = data.flow;

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-6xl">
        <Button variant="ghost" size="sm" onClick={() => navigate("/review-queue")} className="gap-2">
          <ArrowLeft className="w-4 h-4" /> Back to queue
        </Button>

        {/* Flow header */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-foreground">{flow.name}</h2>
                <Badge variant="outline" className="bg-accent text-accent-foreground border-border">
                  {flow.status}
                </Badge>
                {flow.is_official && (
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
                    Official
                  </Badge>
                )}
                {flow.current_version != null && (
                  <Badge variant="outline" className="text-[10px] font-mono">
                    v{flow.current_version}
                  </Badge>
                )}
              </div>
              {flow.description && (
                <p className="text-sm text-muted-foreground">{flow.description}</p>
              )}
              <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-muted-foreground pt-2">
                <span>Creator: <span className="text-foreground">{data.creator?.display_name ?? "Unknown"}</span></span>
                {data.creator?.company && (
                  <>
                    <span>•</span>
                    <span>Company: <span className="text-foreground">{data.creator.company}</span></span>
                  </>
                )}
                <span>•</span>
                <span>Category: {flow.category ?? "—"}</span>
                <span>•</span>
                <span>Nodes: {data.nodes.length}</span>
                <span>•</span>
                <span>API Cost: <span className="font-mono text-foreground">{flow.api_cost ?? flow.base_cost ?? 0}</span></span>
                <span>•</span>
                <span className="font-mono text-[10px] text-muted-foreground/70">id: {flow.id.slice(0, 8)}…</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full flow settings view: thumbnail, preview images, tags, instructions, graph */}
        <FlowSettingsView flow={flow as any} />

        {/* Rubric scoring */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Star className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Rubric Scoring</h3>
                <p className="text-[11px] text-muted-foreground">Score each dimension 0–10</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted-foreground">Total</p>
              <p className="text-2xl font-bold font-mono text-primary">{totalScore}<span className="text-sm text-muted-foreground">/70</span></p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RUBRIC_FIELDS.map((field) => (
              <div key={field.key} className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">{field.label}</Label>
                  <span className="text-sm font-mono font-semibold text-primary">{scores[field.key]}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">{field.description}</p>
                <Slider
                  min={0}
                  max={10}
                  step={1}
                  value={[scores[field.key]]}
                  onValueChange={([v]) => setScores((s) => ({ ...s, [field.key]: v }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Reviewer Notes (visible to creator)</Label>
            <Textarea
              rows={3}
              placeholder="Feedback for the creator…"
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Internal Notes (admin only)</Label>
            <Textarea
              rows={2}
              placeholder="Private notes for the team…"
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Flow Badges */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Award className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Flow Badges</h3>
              <p className="text-[11px] text-muted-foreground">Toggle official, top performing, or enterprise-ready labels</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {(["official_flow", "top_performing", "enterprise_ready"] as const).map((badge) => {
              const has = badges.includes(badge);
              return (
                <Button
                  key={badge}
                  variant={has ? "default" : "outline"}
                  size="sm"
                  disabled={badgeMutation.isPending}
                  onClick={() => badgeMutation.mutate({ badge, remove: has })}
                  className="capitalize gap-1.5"
                >
                  {has ? <Check className="w-3.5 h-3.5" /> : <span className="text-xs">+</span>}
                  {badge.replace(/_/g, " ")}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Pricing Override */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Pricing Override</h3>
                <p className="text-[11px] text-muted-foreground">
                  Set the selling price for this flow directly. Must be ≥ API cost.
                </p>
              </div>
            </div>
            {overrideData?.markup_multiplier_override != null && (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20">
                Override active
              </Badge>
            )}
          </div>

          {overrideLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : overrideData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total API Cost</p>
                  <p className="text-sm font-mono font-semibold text-foreground mt-1">
                    {overrideData.api_cost.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">credits (ต้นทุนรวมทุก node)</p>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Current Selling Price</p>
                  <p className="text-sm font-mono font-semibold text-primary mt-1">
                    {overrideData.selling_price.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">credits (ราคาขายปัจจุบัน)</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
                <div>
                  <Label className="text-xs font-medium">Override selling price</Label>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    เมื่อปิด ราคาจะคำนวณจาก global multiplier ใน Pricing Manager โดยอัตโนมัติ
                  </p>
                </div>
                <Switch
                  checked={overrideEnabled}
                  onCheckedChange={(v) => {
                    setOverrideEnabled(v);
                    if (v && (!overridePrice || overridePrice < overrideData.api_cost)) {
                      setOverridePrice(overrideData.selling_price || overrideData.api_cost);
                    }
                  }}
                />
              </div>

              {overrideEnabled && (
                <div className="space-y-3 rounded-lg border border-border p-3 bg-muted/20">
                  <div className="space-y-1.5">
                    <Label className="text-xs">New Selling Price (credits)</Label>
                    <Input
                      type="number"
                      step={1}
                      min={overrideData.api_cost}
                      value={overridePrice || ""}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        setOverridePrice(isNaN(v) ? 0 : v);
                      }}
                      className="font-mono"
                      placeholder="e.g. 1000"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      ห้ามต่ำกว่า Total API Cost ({overrideData.api_cost.toLocaleString()}) · ไม่มีเพดานสูงสุด
                    </p>
                    {overridePrice > 0 && overrideData.selling_price > 0 && overridePrice >= overrideData.api_cost && (
                      <p className={`text-[10px] font-mono ${
                        overridePrice > overrideData.selling_price
                          ? "text-emerald-500"
                          : overridePrice < overrideData.selling_price
                            ? "text-amber-500"
                            : "text-muted-foreground"
                      }`}>
                        {overridePrice > overrideData.selling_price ? "+" : ""}
                        {(((overridePrice - overrideData.selling_price) /
                          Math.max(overrideData.selling_price, 1)) * 100).toFixed(1)}% vs current
                      </p>
                    )}
                    {overridePrice > 0 && overridePrice < overrideData.api_cost && (
                      <p className="text-[10px] text-destructive">
                        ราคาต่ำกว่า API cost — ต้องตั้ง ≥ {overrideData.api_cost.toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Reason <span className="text-destructive">*</span></Label>
                    <Textarea
                      rows={2}
                      placeholder="e.g. High demand surge pricing"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {overrideData.markup_multiplier_override != null ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowClearConfirm(true)}
                        className="gap-1.5 text-muted-foreground hover:text-destructive"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset to global default
                      </Button>
                    ) : <div />}
                    <Button
                      size="sm"
                      onClick={() => {
                        if (!overridePrice || overridePrice < overrideData.api_cost) {
                          toast.error(`ราคาต้องไม่น้อยกว่า API cost (${overrideData.api_cost.toLocaleString()})`);
                          return;
                        }
                        if (!overrideReason.trim()) {
                          toast.error("Reason is required");
                          return;
                        }
                        if (overrideData.api_cost <= 0) {
                          toast.error("API cost ไม่ถูกต้อง ไม่สามารถคำนวณ multiplier ได้");
                          return;
                        }
                        // Backend stores override as multiplier; convert from price.
                        const multiplier = Number((overridePrice / overrideData.api_cost).toFixed(4));
                        overrideMutation.mutate({ override: multiplier, reason: overrideReason.trim() });
                      }}
                      disabled={overrideMutation.isPending}
                      className="gap-1.5"
                    >
                      {overrideMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save Override
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Pricing data unavailable.</p>
          )}
        </div>

        {/* Decision buttons */}
        <div className="rounded-xl border border-border bg-card p-5 flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            disabled={submitMutation.isPending}
            onClick={() => handleSubmit("changes_requested")}
            className="gap-2"
          >
            {pendingDecision === "changes_requested" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Edit3 className="w-4 h-4" />}
            Request Changes
          </Button>
          <Button
            variant="destructive"
            disabled={submitMutation.isPending}
            onClick={() => handleSubmit("rejected")}
            className="gap-2"
          >
            {pendingDecision === "rejected" ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
            Reject
          </Button>
          <Button
            disabled={submitMutation.isPending}
            onClick={() => handleSubmit("approved")}
            className="gap-2"
          >
            {pendingDecision === "approved" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Approve
          </Button>
        </div>
      </div>

      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear pricing override?</AlertDialogTitle>
            <AlertDialogDescription>
              This flow will revert to the global markup multiplier
              {overrideData ? ` (${overrideData.markup_multiplier}×)` : ""}. The change is logged to the audit trail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5 py-1">
            <Label className="text-xs">Reason <span className="text-destructive">*</span></Label>
            <Textarea
              rows={2}
              placeholder="Why is the override being cleared?"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (!overrideReason.trim()) {
                  toast.error("Reason is required");
                  return;
                }
                overrideMutation.mutate({ override: null, reason: overrideReason.trim() });
              }}
              disabled={overrideMutation.isPending}
            >
              {overrideMutation.isPending ? "Clearing…" : "Clear override"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}