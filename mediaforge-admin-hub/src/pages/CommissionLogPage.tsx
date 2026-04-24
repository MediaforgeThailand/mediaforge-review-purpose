import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Loader2, AlertCircle, Download, ExternalLink, Search, X, Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Pagination, PaginationContent, PaginationItem,
  PaginationNext, PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import partnersBridge, {
  type CommissionStatus,
  type CommissionLogItem,
  type PartnerListItem,
} from "@/lib/partnersBridge";

const PAGE_SIZE = 50;

const STATUS_BUCKETS: { key: string; label: string; tone: string }[] = [
  { key: "holding",  label: "Holding",  tone: "border-amber-500/30 bg-amber-500/10 text-amber-400" },
  { key: "released", label: "Released", tone: "border-blue-500/30 bg-blue-500/10 text-blue-400" },
  { key: "paid",     label: "Paid",     tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" },
  { key: "reversed", label: "Reversed", tone: "border-destructive/30 bg-destructive/10 text-destructive" },
];

function formatTHB(n: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 2,
  }).format(n);
}

function StatusBadge({ status }: { status: string }) {
  const bucket = STATUS_BUCKETS.find((b) => b.key === status);
  return (
    <Badge variant="outline" className={`capitalize ${bucket?.tone ?? ""}`}>
      {status}
    </Badge>
  );
}

function csvEscape(v: unknown) {
  const s = v == null ? "" : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildCsv(rows: CommissionLogItem[]) {
  const headers = [
    "id", "created_at", "status", "partner_user_id", "partner_display_name",
    "partner_email", "referred_user_id", "referred_email",
    "billing_cycle", "cycle_index", "gross_amount_thb", "net_amount_thb",
    "commission_rate", "commission_amount_thb",
    "hold_until", "available_at", "paid_at", "reversed_at",
    "stripe_payment_intent_id",
  ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => csvEscape((r as any)[h])).join(","));
  }
  return lines.join("\n");
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ── Partner picker ────────────────────────────────────────────────
function PartnerPicker({
  value,
  onChange,
}: {
  value: { id: string; label: string } | null;
  onChange: (v: { id: string; label: string } | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["commission-partner-picker", search],
    queryFn: () =>
      partnersBridge.listPartners({
        status: "all",
        search: search || undefined,
        limit: 25,
      }),
    enabled: open,
  });

  const items = data?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="w-full sm:w-[260px] justify-between font-normal"
        >
          <span className="truncate">{value?.label ?? "All partners"}</span>
          {value ? (
            <X
              className="h-3.5 w-3.5 ml-2 opacity-60 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
            />
          ) : (
            <Search className="h-3.5 w-3.5 ml-2 opacity-60" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0" align="start">
        <div className="p-2 border-b">
          <Input
            autoFocus
            placeholder="Search name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8"
          />
        </div>
        <div className="max-h-[280px] overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-6">
              No partners
            </div>
          ) : (
            items.map((p: PartnerListItem) => (
              <button
                key={p.user_id}
                className="w-full text-left px-3 py-2 hover:bg-accent flex flex-col gap-0.5"
                onClick={() => {
                  onChange({
                    id: p.user_id,
                    label: p.display_name ?? p.email ?? p.user_id.slice(0, 8),
                  });
                  setOpen(false);
                }}
              >
                <span className="text-sm font-medium truncate">
                  {p.display_name ?? "—"}
                </span>
                <span className="text-xs text-muted-foreground truncate">
                  {p.email ?? p.user_id.slice(0, 8)}
                </span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ── Page ──────────────────────────────────────────────────────────
export default function CommissionLogPage() {
  const [status, setStatus] = useState<CommissionStatus>("all");
  const [partner, setPartner] = useState<{ id: string; label: string } | null>(null);
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);

  const offset = page * PAGE_SIZE;

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["commission-events", status, partner?.id, page],
    queryFn: () =>
      partnersBridge.listCommissionEvents({
        status,
        partner_user_id: partner?.id || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totals = data?.totals ?? {};
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const grandTotal = useMemo(() => {
    return Object.values(totals).reduce((acc, t: any) => acc + (t.amount_thb ?? 0), 0);
  }, [totals]);

  async function handleExport() {
    setExporting(true);
    try {
      // Pull up to 5000 rows matching current filters (no pagination)
      const all = await partnersBridge.listCommissionEvents({
        status,
        partner_user_id: partner?.id || undefined,
        limit: 200,
        offset: 0,
      });
      let rows = all.items;
      if (all.total > rows.length) {
        const remaining: CommissionLogItem[] = [];
        const pages = Math.min(Math.ceil(all.total / 200), 25); // hard cap 5000
        for (let p = 1; p < pages; p++) {
          const next = await partnersBridge.listCommissionEvents({
            status,
            partner_user_id: partner?.id || undefined,
            limit: 200,
            offset: p * 200,
          });
          remaining.push(...next.items);
        }
        rows = [...rows, ...remaining];
      }

      if (rows.length === 0) {
        toast.warning("No rows to export");
        return;
      }

      const csv = buildCsv(rows);
      const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const tag = [status !== "all" && status, partner?.id?.slice(0, 6)]
        .filter(Boolean)
        .join("-");
      downloadCsv(`commissions${tag ? `-${tag}` : ""}-${ts}.csv`, csv);
      toast.success(`Exported ${rows.length} rows`);
    } catch (e: any) {
      toast.error(`Export failed: ${e?.message ?? "Unknown error"}`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Receipt className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Commission Log</h1>
              <p className="text-sm text-muted-foreground">
                Every commission event across all partners with status totals.
              </p>
            </div>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {total} events
          </Badge>
        </div>

        {/* ─── Totals strip ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {STATUS_BUCKETS.map((b) => {
            const t = totals[b.key] ?? { count: 0, amount_thb: 0 };
            const active = status === b.key;
            return (
              <button
                key={b.key}
                onClick={() => {
                  setStatus(active ? "all" : (b.key as CommissionStatus));
                  setPage(0);
                }}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-muted-foreground capitalize">
                    {b.label}
                  </span>
                  <Badge variant="outline" className={`text-[10px] ${b.tone}`}>
                    {t.count}
                  </Badge>
                </div>
                <div className="font-mono text-sm font-semibold">
                  {formatTHB(t.amount_thb)}
                </div>
              </button>
            );
          })}
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <div className="text-xs font-medium text-muted-foreground mb-1">
              Total (filtered)
            </div>
            <div className="font-mono text-sm font-semibold">
              {formatTHB(grandTotal)}
            </div>
          </div>
        </div>

        {/* ─── Filters + table ─── */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <PartnerPicker value={partner} onChange={(v) => { setPartner(v); setPage(0); }} />
              <Select
                value={status}
                onValueChange={(v) => { setStatus(v as CommissionStatus); setPage(0); }}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="holding">Holding</SelectItem>
                  <SelectItem value="released">Released</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="reversed">Reversed</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex-1" />
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={exporting || isLoading || total === 0}
                className="gap-2"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {error ? (
              <div className="flex items-center gap-2 text-destructive py-8 justify-center">
                <AlertCircle className="h-4 w-4" />
                <span>{(error as Error).message}</span>
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : isLoading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">No commission events</p>
                <p className="text-sm">No events match the current filters.</p>
              </div>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Created</TableHead>
                        <TableHead>Partner</TableHead>
                        <TableHead>Referred</TableHead>
                        <TableHead>Cycle</TableHead>
                        <TableHead className="text-right">Gross ฿</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                        <TableHead className="text-right">Commission ฿</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[60px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(row.created_at).toLocaleString("th-TH", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </TableCell>
                          <TableCell>
                            <Link
                              to={`/partners/${row.partner_user_id}`}
                              className="hover:underline"
                            >
                              <div className="font-medium text-sm truncate max-w-[160px]">
                                {row.partner_display_name ?? "—"}
                              </div>
                              <div className="text-xs text-muted-foreground truncate max-w-[160px]">
                                {row.partner_email ?? row.partner_user_id.slice(0, 8)}
                              </div>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs truncate max-w-[160px]">
                              {row.referred_display_name ?? "—"}
                            </div>
                            <div className="text-[10px] text-muted-foreground truncate max-w-[160px]">
                              {row.referred_email ?? (row.referred_user_id?.slice(0, 8) ?? "—")}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground capitalize whitespace-nowrap">
                            {row.billing_cycle ?? "—"}
                            {row.cycle_index != null && (
                              <span className="text-muted-foreground/60"> · #{row.cycle_index}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {formatTHB(row.gross_amount_thb)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {(row.commission_rate * 100).toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-semibold">
                            {formatTHB(row.commission_amount_thb)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={row.status} />
                          </TableCell>
                          <TableCell>
                            <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                              <Link to={`/partners/${row.partner_user_id}`}>
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {totalPages > 1 && (
                  <Pagination className="pt-4">
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          onClick={(e) => { e.preventDefault(); if (page > 0) setPage(page - 1); }}
                          aria-disabled={page === 0}
                          className={page === 0 ? "pointer-events-none opacity-50" : ""}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <span className="px-3 text-sm text-muted-foreground">
                          Page {page + 1} of {totalPages}
                          {isFetching && (
                            <Loader2 className="inline ml-2 h-3 w-3 animate-spin" />
                          )}
                        </span>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          onClick={(e) => {
                            e.preventDefault();
                            if (page < totalPages - 1) setPage(page + 1);
                          }}
                          aria-disabled={page >= totalPages - 1}
                          className={
                            page >= totalPages - 1
                              ? "pointer-events-none opacity-50"
                              : ""
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
