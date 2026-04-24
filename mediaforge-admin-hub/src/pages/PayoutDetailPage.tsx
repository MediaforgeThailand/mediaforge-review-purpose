import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Loader2, AlertTriangle, ChevronLeft, Copy, CheckCircle2,
  CircleDot, Clock, XCircle, BanknoteIcon,
} from "lucide-react";
import { toast } from "sonner";
import { partnersBridge } from "@/lib/partnersBridge";

function formatTHB(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n);
}
function formatDate(s: string | null | undefined) {
  if (!s) return "—";
  return new Date(s).toLocaleString("th-TH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}
function daysBetween(from: string, to = new Date().toISOString()) {
  const ms = new Date(to).getTime() - new Date(from).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    pending:  "bg-yellow-500/15 text-yellow-600 border-yellow-500/30",
    approved: "bg-blue-500/15 text-blue-600 border-blue-500/30",
    paid:     "bg-green-500/15 text-green-600 border-green-500/30",
    rejected: "bg-red-500/15 text-red-600 border-red-500/30",
    failed:   "bg-red-500/15 text-red-600 border-red-500/30",
  };
  return (
    <Badge variant="outline" className={map[status] ?? ""}>
      {status}
    </Badge>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => {
        navigator.clipboard.writeText(value);
        toast.success(`${label} copied`);
      }}
    >
      <Copy className="h-3.5 w-3.5" />
    </Button>
  );
}

function PhaseBDisabled({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-block">{children}</span>
      </TooltipTrigger>
      <TooltipContent>
        Phase B — pending Main DB RPCs (approve_payout / reject_payout / mark_payout_paid)
      </TooltipContent>
    </Tooltip>
  );
}

export default function PayoutDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["payout", id],
    queryFn: () => partnersBridge.getPayoutDetail(id),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </AdminLayout>
    );
  }

  if (error || !data) {
    return (
      <AdminLayout>
        <div className="py-16 text-center space-y-3">
          <AlertTriangle className="h-6 w-6 mx-auto text-destructive" />
          <div className="text-sm text-destructive">
            {(error as Error)?.message ?? "Payout not found"}
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>
        </div>
      </AdminLayout>
    );
  }

  const { payout, commission_events, commission_events_total } = data;
  const snap = (payout.bank_snapshot ?? {}) as Record<string, any>;
  const bankName = snap.bank_name ?? "—";
  const accNum = snap.bank_account_number ?? snap.account_number ?? "";
  const accName = snap.bank_account_name ?? snap.account_name ?? "—";
  const totalMatches = Math.abs(commission_events_total - payout.amount_thb) < 0.01;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/payouts"><ChevronLeft className="h-4 w-4 mr-1" />Back to payouts</Link>
          </Button>
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">
                {formatTHB(payout.amount_thb)}
              </h1>
              {statusBadge(payout.status)}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Requested by {payout.partner_display_name ?? payout.partner_email ?? "—"}
              {" • "}{daysBetween(payout.requested_at)} day(s) ago
            </p>
          </div>
        </div>

        {/* Top grid: Request info + Bank info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Request info</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Partner</span>
                <span className="font-medium">{payout.partner_display_name ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email</span>
                <span>{payout.partner_email ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-mono">{formatTHB(payout.amount_thb)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requested at</span>
                <span>{formatDate(payout.requested_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Days waiting</span>
                <span>{daysBetween(payout.requested_at)}d</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BanknoteIcon className="h-4 w-4" />Bank info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bank</span>
                <span className="font-medium">{bankName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Account number</span>
                <span className="flex items-center gap-1">
                  <span className="font-mono">{accNum || "—"}</span>
                  {accNum && <CopyButton value={String(accNum)} label="Account number" />}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Account name</span>
                <span className="flex items-center gap-1">
                  <span>{accName}</span>
                  {accName !== "—" && <CopyButton value={String(accName)} label="Account name" />}
                </span>
              </div>
              {payout.bank_reference && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Bank reference</span>
                  <span className="flex items-center gap-1">
                    <span className="font-mono text-xs">{payout.bank_reference}</span>
                    <CopyButton value={payout.bank_reference} label="Bank reference" />
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Linked commission events */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Linked commission events ({commission_events.length})</span>
              <span className={`text-sm font-mono ${totalMatches ? "text-green-600" : "text-yellow-600"}`}>
                Σ {formatTHB(commission_events_total)}
                {!totalMatches && " ⚠️ mismatch"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {commission_events.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No commission events linked to this payout.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Referred user</TableHead>
                    <TableHead>Cycle</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {commission_events.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="text-sm">{formatDate(e.created_at)}</TableCell>
                      <TableCell className="text-sm">
                        <div>{e.referred_display_name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{e.referred_email ?? ""}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {e.billing_cycle ?? "—"} #{e.cycle_index ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatTHB(Number(e.commission_amount_thb))}
                      </TableCell>
                      <TableCell>{statusBadge(e.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader><CardTitle className="text-base">Timeline</CardTitle></CardHeader>
          <CardContent>
            <ol className="space-y-3">
              <li className="flex items-start gap-3 text-sm">
                <CircleDot className="h-4 w-4 mt-0.5 text-yellow-500" />
                <div>
                  <div className="font-medium">Requested</div>
                  <div className="text-muted-foreground text-xs">{formatDate(payout.requested_at)}</div>
                </div>
              </li>
              {payout.approved_at && (
                <li className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-blue-500" />
                  <div>
                    <div className="font-medium">Approved</div>
                    <div className="text-muted-foreground text-xs">
                      {formatDate(payout.approved_at)}
                      {payout.approved_by && ` • by ${payout.approved_by}`}
                    </div>
                  </div>
                </li>
              )}
              {payout.paid_at && (
                <li className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-500" />
                  <div>
                    <div className="font-medium">Paid</div>
                    <div className="text-muted-foreground text-xs">
                      {formatDate(payout.paid_at)}
                      {payout.paid_by && ` • by ${payout.paid_by}`}
                      {payout.bank_reference && ` • ref ${payout.bank_reference}`}
                    </div>
                  </div>
                </li>
              )}
              {payout.status === "rejected" && (
                <li className="flex items-start gap-3 text-sm">
                  <XCircle className="h-4 w-4 mt-0.5 text-red-500" />
                  <div>
                    <div className="font-medium">Rejected</div>
                    <div className="text-muted-foreground text-xs">
                      {payout.rejection_reason ?? "(no reason given)"}
                    </div>
                  </div>
                </li>
              )}
              {!payout.approved_at && !payout.paid_at && payout.status === "pending" && (
                <li className="flex items-start gap-3 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4 mt-0.5" />
                  <div>Awaiting admin approval</div>
                </li>
              )}
            </ol>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payout actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {payout.status === "pending" && (
                <>
                  <PhaseBDisabled>
                    <Button disabled>Approve</Button>
                  </PhaseBDisabled>
                  <PhaseBDisabled>
                    <Button variant="destructive" disabled>Reject with reason</Button>
                  </PhaseBDisabled>
                </>
              )}
              {payout.status === "approved" && (
                <PhaseBDisabled>
                  <Button disabled>Mark as Paid</Button>
                </PhaseBDisabled>
              )}
              {payout.status === "paid" && (
                <p className="text-sm text-muted-foreground">
                  This payout was completed on {formatDate(payout.paid_at)}.
                </p>
              )}
              {payout.status === "rejected" && (
                <p className="text-sm text-muted-foreground">
                  Rejected: {payout.rejection_reason ?? "(no reason)"}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Phase B mutations (approve / reject / mark paid) will be enabled once Main DB exposes
              <code className="mx-1 px-1 bg-muted rounded">approve_payout</code>,
              <code className="mx-1 px-1 bg-muted rounded">reject_payout</code>, and
              <code className="mx-1 px-1 bg-muted rounded">mark_payout_paid</code> RPCs (atomic with
              commission_events status flip).
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
