import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  TrendingUp,
  Users,
  DollarSign,
  Percent,
  Lock,
} from "lucide-react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import partnersBridge from "@/lib/partnersBridge";

function formatTHB(n: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(n);
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("th-TH", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function commissionStatusVariant(s: string): "default" | "secondary" | "destructive" | "outline" {
  switch (s) {
    case "paid":
      return "default";
    case "available":
      return "secondary";
    case "holding":
      return "outline";
    case "reversed":
    case "voided":
      return "destructive";
    default:
      return "outline";
  }
}

function PhaseBLockedButton({ label }: { label: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block">
            <Button variant="outline" size="sm" disabled>
              <Lock className="mr-2 h-3.5 w-3.5" />
              {label}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          Phase B — coming soon. Approved scope: read-only first.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default function PartnerDetailPage() {
  const { id: userId } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["partner-detail", userId],
    queryFn: () => partnersBridge.getPartnerDetail(userId!),
    enabled: !!userId,
  });

  if (!userId) {
    return (
      <AdminLayout>
        <div className="text-destructive">Missing partner id.</div>
      </AdminLayout>
    );
  }

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </AdminLayout>
    );
  }

  if (error) {
    return (
      <AdminLayout>
        <div className="space-y-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/partners">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to partners
            </Link>
          </Button>
          <Card>
            <CardContent className="flex items-center gap-2 text-destructive py-8 justify-center">
              <AlertCircle className="h-4 w-4" />
              <span>{(error as Error).message}</span>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  if (!data) return null;
  const { partner, stats, commission_events, referrals, payouts, fraud_flags } = data;
  const initials = (partner.display_name ?? partner.email ?? "?")
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <AdminLayout>
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm">
          <Link to="/partners">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to partners
          </Link>
        </Button>

        {/* ── Partner Info Card ── */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-6 sm:items-center justify-between">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  {partner.avatar_url ? (
                    <AvatarImage src={partner.avatar_url} />
                  ) : null}
                  <AvatarFallback className="text-lg">{initials}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-2xl font-semibold">
                      {partner.display_name ?? "—"}
                    </h1>
                    {partner.suspended_at ? (
                      <Badge variant="destructive">suspended</Badge>
                    ) : (
                      <Badge variant="outline" className="border-success/30 bg-success/10 text-success">
                        active
                      </Badge>
                    )}
                    <Badge variant="secondary" className="capitalize">{partner.tier}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {partner.email ?? partner.user_id}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Approved {fmtDate(partner.approved_at)} · Rate{" "}
                    {(partner.commission_rate * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <PhaseBLockedButton
                  label={partner.suspended_at ? "Unsuspend" : "Suspend"}
                />
                <PhaseBLockedButton label="Adjust rate" />
                <PhaseBLockedButton label="Change tier" />
              </div>
            </div>
            {partner.suspended_at && partner.suspended_reason && (
              <div className="mt-4 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-sm">
                <span className="font-medium">Suspension reason:</span>{" "}
                {partner.suspended_reason}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Stats Grid ── */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<DollarSign className="h-4 w-4" />}
            label="Lifetime commission"
            value={formatTHB(stats.lifetime_commission_thb)}
            sublabel={`Paid out ${formatTHB(partner.lifetime_paid_thb)}`}
          />
          <StatCard
            icon={<Users className="h-4 w-4" />}
            label="Total referrals"
            value={stats.total_referrals.toLocaleString()}
          />
          <StatCard
            icon={<TrendingUp className="h-4 w-4" />}
            label="Paying referrals"
            value={stats.paying_referrals.toLocaleString()}
          />
          <StatCard
            icon={<Percent className="h-4 w-4" />}
            label="Conversion rate"
            value={`${(stats.conversion_rate * 100).toFixed(1)}%`}
          />
        </div>

        {/* ── Tabbed tables ── */}
        <Tabs defaultValue="commissions" className="space-y-4">
          <TabsList>
            <TabsTrigger value="commissions">
              Commissions ({commission_events.length})
            </TabsTrigger>
            <TabsTrigger value="referrals">
              Referrals ({referrals.length})
            </TabsTrigger>
            <TabsTrigger value="payouts">Payouts ({payouts.length})</TabsTrigger>
            <TabsTrigger value="fraud">
              Fraud flags ({fraud_flags.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="commissions">
            <Card>
              <CardContent className="pt-6">
                {commission_events.length === 0 ? (
                  <EmptyState message="No commission events yet." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Amount ฿</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Cycle</TableHead>
                        <TableHead>Referred user</TableHead>
                        <TableHead>Payment intent</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {commission_events.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="text-xs">
                            {fmtDate(e.created_at)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatTHB(e.commission_amount_thb)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={commissionStatusVariant(e.status)}>
                              {e.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {e.billing_cycle ?? "—"}{" "}
                            {e.cycle_index != null ? `#${e.cycle_index}` : ""}
                          </TableCell>
                          <TableCell className="text-sm">
                            {e.referred_display_name ?? e.referred_email ?? "—"}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground truncate max-w-[180px]">
                            {e.stripe_payment_intent_id ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="referrals">
            <Card>
              <CardContent className="pt-6">
                {referrals.length === 0 ? (
                  <EmptyState message="No referrals yet." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Referred user</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Code type</TableHead>
                        <TableHead>Confirmed</TableHead>
                        <TableHead className="text-right">Risk</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {referrals.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="text-xs">
                            {fmtDate(r.created_at)}
                          </TableCell>
                          <TableCell className="text-sm">
                            {r.referred_display_name ?? r.referred_email ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{r.attribution_status}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {r.code_type ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {fmtDate(r.confirmed_at)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {r.risk_score ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payouts">
            <Card>
              <CardContent className="pt-6">
                {payouts.length === 0 ? (
                  <EmptyState message="No payout requests yet." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Requested</TableHead>
                        <TableHead className="text-right">Amount ฿</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Bank ref</TableHead>
                        <TableHead>Processed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payouts.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="text-xs">
                            {fmtDate(p.requested_at)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatTHB(p.amount_thb)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{p.status}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {p.bank_reference ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {fmtDate(p.processed_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fraud">
            <Card>
              <CardContent className="pt-6">
                {fraud_flags.length === 0 ? (
                  <EmptyState message="No fraud flags." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Kind</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Action</TableHead>
                        <TableHead>Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fraud_flags.map((f) => (
                        <TableRow key={f.id}>
                          <TableCell className="text-xs">
                            {fmtDate(f.created_at)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{f.kind}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                f.severity === "high"
                                  ? "destructive"
                                  : "secondary"
                              }
                            >
                              {f.severity}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{f.status}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {f.action_taken ?? "—"}
                          </TableCell>
                          <TableCell>
                            <details className="text-xs">
                              <summary className="cursor-pointer text-muted-foreground">
                                view
                              </summary>
                              <pre className="mt-2 p-2 rounded bg-muted text-xs overflow-x-auto">
                                {JSON.stringify(f.details ?? {}, null, 2)}
                              </pre>
                            </details>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}

function StatCard({
  icon,
  label,
  value,
  sublabel,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </CardTitle>
        <div className="text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        {sublabel && (
          <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-10 text-sm text-muted-foreground">
      {message}
    </div>
  );
}
