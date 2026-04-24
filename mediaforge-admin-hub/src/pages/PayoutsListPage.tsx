import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Loader2, Download, AlertTriangle, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { partnersBridge, type PayoutStatus } from "@/lib/partnersBridge";

const TABS: { value: PayoutStatus; label: string }[] = [
  { value: "pending",  label: "Pending" },
  { value: "approved", label: "Approved / To Pay" },
  { value: "paid",     label: "Paid" },
  { value: "rejected", label: "Rejected" },
  { value: "all",      label: "All" },
];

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

function daysBetween(from: string, to = new Date().toISOString()): number {
  const ms = new Date(to).getTime() - new Date(from).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function formatTHB(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n);
}

export default function PayoutsListPage() {
  const [tab, setTab] = useState<PayoutStatus>("pending");
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["payouts", tab],
    queryFn: () => partnersBridge.listPayouts({ status: tab, limit: 100 }),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await partnersBridge.exportApprovedPayouts();
      if (res.row_count === 0) {
        toast.warning("No approved payouts to export", {
          description: res.skipped_count > 0 ? `${res.skipped_count} skipped (see details)` : undefined,
        });
      } else {
        // Trigger browser download
        const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        a.href = url;
        a.download = `payouts_${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast.success(`Exported ${res.row_count} payout${res.row_count === 1 ? "" : "s"}`, {
          description: res.skipped_count > 0
            ? `⚠️ ${res.skipped_count} skipped — check bank name on those rows`
            : undefined,
        });
      }
      if (res.skipped.length) {
        console.warn("[payouts export] skipped rows:", res.skipped);
      }
    } catch (e: any) {
      toast.error("Export failed", { description: e?.message ?? String(e) });
    } finally {
      setExporting(false);
    }
  };

  const rows = data?.items ?? [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Payouts</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Approve withdrawal requests and mark them paid after bank transfer.
            </p>
          </div>
          {tab === "approved" && (
            <Button onClick={handleExport} disabled={exporting || rows.length === 0}>
              {exporting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Export Approved for Bank
            </Button>
          )}
        </div>

        <Card>
          <CardHeader className="pb-2">
            <Tabs value={tab} onValueChange={(v) => setTab(v as PayoutStatus)}>
              <TabsList>
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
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
                No payouts in this status.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Requested</TableHead>
                    <TableHead>Partner</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Days waiting</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-sm">
                        {new Date(r.requested_at).toLocaleDateString("th-TH", {
                          year: "numeric", month: "short", day: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{r.partner_display_name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{r.partner_email ?? "—"}</div>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatTHB(r.amount_thb)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {r.bank_name ? (
                          <>
                            <div>{r.bank_name}</div>
                            <div className="text-xs text-muted-foreground">
                              ••••{r.account_last4 ?? "????"}
                            </div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{statusBadge(r.status)}</TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {daysBetween(r.requested_at)}d
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="icon">
                          <Link to={`/payouts/${r.id}`}>
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
