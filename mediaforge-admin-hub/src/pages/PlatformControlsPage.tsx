import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import {
  Sliders,
  Save,
  Loader2,
  AlertTriangle,
  ScrollText,
  Sparkles,
  Zap,
  Gauge,
  ArrowRight,
} from "lucide-react";

type TierValue = "auto" | "force_standard" | "force_flex";

interface AuditLogRow {
  id: string;
  action: string;
  details: any;
  created_at: string;
}

const TIER_OPTIONS: {
  value: TierValue;
  label: string;
  description: string;
  icon: typeof Gauge;
  badgeClass: string;
  ringClass: string;
}[] = [
  {
    value: "auto",
    label: "Auto",
    description: "Honor what the user / request payload asks for (Standard by default, Flex if opted-in).",
    icon: Gauge,
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    ringClass: "ring-emerald-500/40",
  },
  {
    value: "force_standard",
    label: "Force Standard",
    description: "Override every Nano Banana Pro request to Standard tier. Faster, more expensive, ignores user FLEX flag.",
    icon: Sparkles,
    badgeClass: "bg-sky-500/10 text-sky-400 border-sky-500/20",
    ringClass: "ring-sky-500/40",
  },
  {
    value: "force_flex",
    label: "Force Flex",
    description: "Override every Nano Banana Pro request to Flex tier. Lower cost, slower, drains queue backlog.",
    icon: Zap,
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    ringClass: "ring-amber-500/40",
  },
];

const TIER_AUDIT_ACTION = "set_nano_banana_tier_override";

export default function PlatformControlsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [pendingValue, setPendingValue] = useState<TierValue>("auto");
  const [reason, setReason] = useState("");

  /* ── Current tier ── */
  const { data: tierData, isLoading: tierLoading } = useQuery({
    queryKey: ["nano-banana-tier"],
    queryFn: async () => {
      const res = await adminApi<any>("get_nano_banana_tier_override");
      const value = (res?.value ?? res?.data?.value ?? res?.tier_override ?? res?.data?.tier_override ?? "auto") as TierValue;
      return { value };
    },
  });

  const currentValue: TierValue = tierData?.value ?? "auto";

  useEffect(() => {
    setPendingValue(currentValue);
  }, [currentValue]);

  const dirty = pendingValue !== currentValue;

  /* ── Audit log (last 10 tier changes) ── */
  const { data: auditLogs, isLoading: auditLoading } = useQuery({
    queryKey: ["audit-log", TIER_AUDIT_ACTION],
    queryFn: async () => {
      const res = await adminApi<{ data: AuditLogRow[] }>("list_audit_logs", {
        action: TIER_AUDIT_ACTION,
        limit: 10,
      });
      return res?.data ?? [];
    },
  });

  /* ── Save mutation ── */
  const saveMutation = useMutation({
    mutationFn: async (vars: { value: TierValue; reason: string }) =>
      adminApi("set_nano_banana_tier_override", {
        value: vars.value,
        tier_override: vars.value,
        actor_email: user?.email ?? "unknown",
        reason: vars.reason || null,
      }),
    onSuccess: () => {
      toast.success(`Nano Banana tier set to ${pendingValue.toUpperCase()}`);
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["nano-banana-tier"] });
      queryClient.invalidateQueries({ queryKey: ["audit-log", TIER_AUDIT_ACTION] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSave = () => {
    if (!dirty) return;
    if (!reason.trim()) {
      toast.error("Please add a reason for this change (audit trail).");
      return;
    }
    saveMutation.mutate({ value: pendingValue, reason: reason.trim() });
  };

  const currentMeta = useMemo(
    () => TIER_OPTIONS.find((o) => o.value === currentValue) ?? TIER_OPTIONS[0],
    [currentValue],
  );

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Sliders className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Platform Controls</h1>
              <p className="text-xs text-muted-foreground">
                Real-time runtime overrides — changes propagate without redeploy.
              </p>
            </div>
          </div>
        </div>

        {/* Nano Banana Tier section */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="p-5 border-b border-border bg-muted/20">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">Nano Banana Performance Tier</h2>
                <p className="text-[11px] text-muted-foreground">
                  Globally force the runtime tier used for every Nano Banana Pro request.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Currently</span>
                {tierLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                ) : (
                  <Badge variant="outline" className={currentMeta.badgeClass}>
                    {currentMeta.label.toUpperCase()}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Warning banner */}
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-300/90">
                Changes apply to <strong>ALL</strong> Nano Banana Pro requests within ~5 seconds. No restart required.
              </p>
            </div>

            {/* Radio group */}
            <RadioGroup
              value={pendingValue}
              onValueChange={(v) => setPendingValue(v as TierValue)}
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              {TIER_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = pendingValue === opt.value;
                return (
                  <label
                    key={opt.value}
                    htmlFor={`tier-${opt.value}`}
                    className={`relative cursor-pointer rounded-lg border p-3 space-y-2 transition-all ${
                      selected
                        ? `border-primary bg-primary/5 ring-2 ${opt.ringClass}`
                        : "border-border bg-muted/20 hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="text-sm font-semibold text-foreground">{opt.label}</span>
                      </div>
                      <RadioGroupItem id={`tier-${opt.value}`} value={opt.value} />
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">{opt.description}</p>
                  </label>
                );
              })}
            </RadioGroup>

            {/* Reason field */}
            <div className="space-y-1.5">
              <Label className="text-xs">
                Reason {dirty && <span className="text-destructive">*</span>}
              </Label>
              <Textarea
                rows={2}
                placeholder="e.g. Queue backlog 500+, switching to Flex tier"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={!dirty}
              />
              <p className="text-[10px] text-muted-foreground">
                Logged to <code className="font-mono">admin_audit_logs</code> with your email.
              </p>
            </div>

            {/* Save row */}
            <div className="flex items-center justify-end gap-2 pt-1">
              {dirty && (
                <Button variant="ghost" size="sm" onClick={() => { setPendingValue(currentValue); setReason(""); }}>
                  Cancel
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleSave}
                disabled={!dirty || saveMutation.isPending}
                className="gap-1.5"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Apply Change
              </Button>
            </div>
          </div>
        </div>

        {/* Inline audit log */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between bg-muted/20">
            <div className="flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold text-foreground">Recent Tier Changes</h3>
              <span className="text-[10px] text-muted-foreground">(last 10)</span>
            </div>
            <Link
              to={`/audit?action=${TIER_AUDIT_ACTION}`}
              className="text-xs text-primary hover:underline inline-flex items-center gap-1"
            >
              View full history <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {auditLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : !auditLogs || auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No tier changes recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {auditLogs.map((log) => {
                const value = (log.details?.value ?? log.details?.new_value ?? "—") as string;
                const actor = log.details?.actor_email ?? log.details?.admin_email ?? "—";
                const r = log.details?.reason ?? "";
                const meta = TIER_OPTIONS.find((o) => o.value === value);
                return (
                  <div key={log.id} className="p-3 flex items-start justify-between gap-3 hover:bg-muted/20">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className={meta?.badgeClass ?? "bg-muted text-muted-foreground"}
                        >
                          {(meta?.label ?? value).toUpperCase()}
                        </Badge>
                        <span className="text-xs text-muted-foreground">by</span>
                        <span className="text-xs font-mono text-foreground">{actor}</span>
                      </div>
                      {r && <p className="text-[11px] text-muted-foreground italic truncate">"{r}"</p>}
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
