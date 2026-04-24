import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Loader2, AlertTriangle, ExternalLink, Shield, ShieldAlert, UserX, Ban,
} from "lucide-react";
import { toast } from "sonner";
import {
  partnersBridge,
  type FraudFlagListItem,
  type FraudStatus,
  type FraudSeverity,
} from "@/lib/partnersBridge";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500/15 text-red-600 border-red-500/30",
  high:     "bg-orange-500/15 text-orange-600 border-orange-500/30",
  medium:   "bg-yellow-500/15 text-yellow-600 border-yellow-500/30",
  low:      "bg-muted text-muted-foreground border-border",
};
const STATUS_COLORS: Record<string, string> = {
  open:          "bg-red-500/15 text-red-600 border-red-500/30",
  investigating: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  dismissed:     "bg-muted text-muted-foreground border-border",
  actioned:      "bg-green-500/15 text-green-600 border-green-500/30",
};

function severityBadge(s: string) {
  return <Badge variant="outline" className={SEVERITY_COLORS[s] ?? ""}>{s}</Badge>;
}
function statusBadge(s: string) {
  return <Badge variant="outline" className={STATUS_COLORS[s] ?? ""}>{s}</Badge>;
}

function PhaseBDisabled({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className="inline-block">{children}</span></TooltipTrigger>
      <TooltipContent>Phase B — pending Main DB RPC (revoke_commission, suspend_partner)</TooltipContent>
    </Tooltip>
  );
}

function detailsPreview(details: Record<string, unknown>): string {
  const keys = Object.keys(details ?? {}).slice(0, 3);
  if (keys.length === 0) return "—";
  return keys.map((k) => `${k}: ${JSON.stringify((details as any)[k])}`).join(", ").slice(0, 80);
}

export default function FraudAlertsPage() {
  const qc = useQueryClient();
  const [status, setStatus]     = useState<FraudStatus>("open");
  const [severity, setSeverity] = useState<FraudSeverity>("all");
  const [kind, setKind]         = useState<string>("all");
  const [openId, setOpenId]     = useState<string | null>(null);
  const [dismissReason, setDismissReason] = useState("");

  const { data: list, isLoading, error, refetch } = useQuery({
    queryKey: ["fraud_flags", status, severity, kind],
    queryFn: () => partnersBridge.listFraudFlags({ status, severity, kind, limit: 100 }),
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["fraud_flag", openId],
    queryFn: () => partnersBridge.getFraudFlagDetail(openId!),
    enabled: !!openId,
  });

  const investigateMut = useMutation({
    mutationFn: (id: string) => partnersBridge.markFraudInvestigating(id),
    onSuccess: () => {
      toast.success("Marked as investigating");
      qc.invalidateQueries({ queryKey: ["fraud_flags"] });
      qc.invalidateQueries({ queryKey: ["fraud_flag", openId] });
    },
    onError: (e: any) => toast.error("Failed", { description: e?.message }),
  });

  const dismissMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      partnersBridge.dismissFraudFlag(id, reason),
    onSuccess: () => {
      toast.success("Flag dismissed");
      setDismissReason("");
      qc.invalidateQueries({ queryKey: ["fraud_flags"] });
      qc.invalidateQueries({ queryKey: ["fraud_flag", openId] });
      setOpenId(null);
    },
    onError: (e: any) => toast.error("Dismiss failed", { description: e?.message }),
  });

  const rows: FraudFlagListItem[] = list?.items ?? [];

  const kinds = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(r.kind);
    return Array.from(set);
  }, [rows]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-destructive" />
              Fraud Alerts
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Triage suspicious referral patterns and account flags raised by the Main DB.
            </p>
          </div>
          {list && (
            <div className="flex gap-2 text-xs">
              <Badge variant="outline" className={SEVERITY_COLORS.critical}>
                {list.counts.critical} critical
              </Badge>
              <Badge variant="outline" className={SEVERITY_COLORS.high}>
                {list.counts.high} high
              </Badge>
              <Badge variant="outline" className={SEVERITY_COLORS.medium}>
                {list.counts.medium} medium
              </Badge>
              <Badge variant="outline">{list.counts.open} open</Badge>
            </div>
          )}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as FraudStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["all","open","investigating","dismissed","actioned"] as FraudStatus[]).map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Severity</Label>
                <Select value={severity} onValueChange={(v) => setSeverity(v as FraudSeverity)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["all","low","medium","high","critical"] as FraudSeverity[]).map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Kind</Label>
                <Select value={kind} onValueChange={setKind}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">all</SelectItem>
                    {kinds.map((k) => (
                      <SelectItem key={k} value={k}>{k}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="py-8 text-center text-sm text-destructive flex flex-col items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                <span>{(error as Error).message}</span>
                <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>
              </div>
            ) : rows.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No fraud flags match the current filters.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Created</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Kind</TableHead>
                    <TableHead>Partner</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setOpenId(r.id)}
                    >
                      <TableCell className="text-sm whitespace-nowrap">
                        {new Date(r.created_at).toLocaleString("th-TH", {
                          year: "numeric", month: "short", day: "numeric",
                          hour: "2-digit", minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell>{severityBadge(r.severity)}</TableCell>
                      <TableCell className="font-mono text-xs">{r.kind}</TableCell>
                      <TableCell>
                        {r.partner_display_name ? (
                          <Link
                            to={`/partners/${r.partner_id}`}
                            className="font-medium hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {r.partner_display_name}
                          </Link>
                        ) : <span className="text-muted-foreground">—</span>}
                        <div className="text-xs text-muted-foreground">{r.partner_email ?? ""}</div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                        {detailsPreview(r.details)}
                      </TableCell>
                      <TableCell>{statusBadge(r.status)}</TableCell>
                      <TableCell><ExternalLink className="h-4 w-4 text-muted-foreground" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail drawer */}
      <Sheet open={!!openId} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Fraud flag detail
            </SheetTitle>
            <SheetDescription>Review evidence, then triage or escalate.</SheetDescription>
          </SheetHeader>

          {detailLoading || !detail ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* Metadata */}
              <section className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {severityBadge(detail.flag.severity)}
                  {statusBadge(detail.flag.status)}
                  <span className="font-mono text-xs text-muted-foreground">{detail.flag.kind}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Created {new Date(detail.flag.created_at).toLocaleString("th-TH")}
                  {detail.flag.actioned_at && ` • Actioned ${new Date(detail.flag.actioned_at).toLocaleString("th-TH")}`}
                </div>
                {detail.flag.action_taken && (
                  <div className="text-xs">Action taken: <span className="font-medium">{detail.flag.action_taken}</span></div>
                )}
              </section>

              {/* Details JSON */}
              <section>
                <h3 className="text-sm font-semibold mb-2">Details</h3>
                <pre className="text-xs bg-muted/50 border border-border rounded p-3 overflow-x-auto max-h-64">
{JSON.stringify(detail.flag.details ?? {}, null, 2)}
                </pre>
              </section>

              {/* Partner */}
              {detail.partner && (
                <section>
                  <h3 className="text-sm font-semibold mb-2">Partner</h3>
                  <div className="text-sm bg-muted/30 border border-border rounded p-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{(detail.partner as any).display_name ?? "—"}</span>
                      <Link
                        to={`/partners/${detail.flag.partner_id}`}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        Open profile <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                    <div className="text-xs text-muted-foreground">{(detail.partner as any).email ?? "—"}</div>
                    <div className="text-xs flex gap-3 pt-1">
                      <span>Tier: <b>{(detail.partner as any).tier ?? "standard"}</b></span>
                      <span>Lifetime: <b>฿{Number((detail.partner as any).lifetime_commission_thb ?? 0).toLocaleString()}</b></span>
                      {(detail.partner as any).suspended_at && (
                        <Badge variant="destructive" className="text-[10px]">suspended</Badge>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Related events */}
              <section>
                <h3 className="text-sm font-semibold mb-2">
                  Commission events ±7 days ({detail.commission_events.length})
                </h3>
                {detail.commission_events.length === 0 ? (
                  <p className="text-xs text-muted-foreground">None in window.</p>
                ) : (
                  <div className="text-xs space-y-1 max-h-40 overflow-y-auto border border-border rounded">
                    {detail.commission_events.map((e: any) => (
                      <div key={e.id} className="flex justify-between gap-2 px-2 py-1 odd:bg-muted/20">
                        <span className="text-muted-foreground">
                          {new Date(e.created_at).toLocaleDateString("th-TH")}
                        </span>
                        <span className="truncate flex-1">{e.referred_email ?? e.referred_user_id}</span>
                        <span className="font-mono">฿{Number(e.commission_amount_thb).toLocaleString()}</span>
                        <span>{e.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Related referrals */}
              <section>
                <h3 className="text-sm font-semibold mb-2">
                  Referrals ±7 days ({detail.referrals.length})
                </h3>
                {detail.referrals.length === 0 ? (
                  <p className="text-xs text-muted-foreground">None in window.</p>
                ) : (
                  <div className="text-xs space-y-1 max-h-40 overflow-y-auto border border-border rounded">
                    {detail.referrals.map((r: any) => (
                      <div key={r.id} className="flex justify-between gap-2 px-2 py-1 odd:bg-muted/20">
                        <span className="text-muted-foreground">
                          {new Date(r.created_at).toLocaleDateString("th-TH")}
                        </span>
                        <span className="truncate flex-1">{r.referred_email ?? r.referred_user_id}</span>
                        <span>{r.attribution_status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Actions */}
              <section className="border-t border-border pt-4 space-y-3">
                <h3 className="text-sm font-semibold">Actions</h3>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={detail.flag.status === "investigating" || investigateMut.isPending}
                    onClick={() => investigateMut.mutate(detail.flag.id)}
                  >
                    {investigateMut.isPending && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}
                    Mark as Investigating
                  </Button>
                  <PhaseBDisabled>
                    <Button variant="outline" size="sm" disabled>
                      <UserX className="h-3 w-3 mr-2" />Suspend partner
                    </Button>
                  </PhaseBDisabled>
                  <PhaseBDisabled>
                    <Button variant="outline" size="sm" disabled>
                      <Ban className="h-3 w-3 mr-2" />Revoke commissions
                    </Button>
                  </PhaseBDisabled>
                </div>

                {(detail.flag.status === "open" || detail.flag.status === "investigating") && (
                  <div className="space-y-2 border border-border rounded p-3 bg-muted/20">
                    <Label className="text-xs">Dismissal reason (required)</Label>
                    <Textarea
                      value={dismissReason}
                      onChange={(e) => setDismissReason(e.target.value)}
                      placeholder="e.g. False positive — verified legitimate referrals"
                      rows={2}
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={!dismissReason.trim() || dismissMut.isPending}
                      onClick={() => dismissMut.mutate({ id: detail.flag.id, reason: dismissReason.trim() })}
                    >
                      {dismissMut.isPending && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}
                      Dismiss flag
                    </Button>
                  </div>
                )}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </AdminLayout>
  );
}
