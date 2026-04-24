import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatDistanceToNow, format } from "date-fns";
import {
  Search,
  Download,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Inbox,
  CalendarIcon,
  MoreHorizontal,
} from "lucide-react";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import {
  affiliateBridge,
  type ApplicationStatus,
  type PartnerApplicationListItem,
  type PartnerApplicationDetail,
} from "@/lib/affiliateBridge";
import { KycDetailDrawer } from "@/components/kyc/KycDetailDrawer";

type TabKey = "pending" | "in_review" | "needs_info" | "approved" | "rejected" | "all";

const TABS: { key: TabKey; label: string; status?: ApplicationStatus }[] = [
  { key: "pending", label: "Pending", status: "submitted" },
  { key: "in_review", label: "In Review", status: "in_review" },
  { key: "needs_info", label: "Needs Info", status: "needs_info" },
  { key: "approved", label: "Approved", status: "approved" },
  { key: "rejected", label: "Rejected", status: "rejected" },
  { key: "all", label: "All" },
];

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  draft: "bg-muted text-muted-foreground border-border",
  submitted: "bg-info/10 text-info border-info/20",
  in_review: "bg-warning/10 text-warning border-warning/20",
  needs_info: "bg-warning/15 text-warning border-warning/30",
  approved: "bg-success/10 text-success border-success/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function KycReviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabKey) || "pending";

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [pageSize, setPageSize] = useState(25);
  const [offset, setOffset] = useState(0);

  const [items, setItems] = useState<PartnerApplicationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<TabKey, number>>({
    pending: 0,
    in_review: 0,
    needs_info: 0,
    approved: 0,
    rejected: 0,
    all: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<PartnerApplicationDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Sync tab → URL
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
    setOffset(0);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeTab = TABS.find((t) => t.key === tab)!;

  const loadList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await affiliateBridge.listPartnerApplications({
        status: activeTab.status ?? "all",
        search: search.trim() || undefined,
        date_from: dateFrom?.toISOString(),
        date_to: dateTo?.toISOString(),
        limit: pageSize,
        offset,
      });
      setItems(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (e: any) {
      setError(e.message || "Failed to load applications");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  const loadCounts = async () => {
    // Cheap aggregate: hit each status individually with limit=1
    const statuses: { key: TabKey; status?: ApplicationStatus }[] = TABS;
    try {
      const results = await Promise.all(
        statuses.map((t) =>
          affiliateBridge
            .listPartnerApplications({
              status: t.status ?? "all",
              limit: 1,
              offset: 0,
            })
            .then((r) => [t.key, r.total ?? 0] as const)
            .catch(() => [t.key, 0] as const),
        ),
      );
      const map: Record<TabKey, number> = {
        pending: 0,
        in_review: 0,
        needs_info: 0,
        approved: 0,
        rejected: 0,
        all: 0,
      };
      for (const [k, v] of results) map[k] = v;
      setCounts(map);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadList();
  }, [tab, pageSize, offset]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadCounts();
  }, []);

  const onSearch = () => {
    setOffset(0);
    loadList();
  };

  const onSelectRow = async (row: PartnerApplicationListItem & { _raw?: any }) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    setSelected(null);

    // Hydrate immediately from the cached list row so the drawer renders fast.
    if (row._raw) {
      setSelected(affiliateBridge.detailFromListRow(row._raw));
      setDetailLoading(false);
    }

    // Always refresh in the background — signed document URLs from the
    // list response have a short TTL and may already be expired by the time
    // the user opens the drawer. Refetching gives us fresh signed URLs.
    try {
      const detail = await affiliateBridge.getPartnerApplication(row.id);
      if (detail) setSelected(detail);
    } catch {
      // Silent — cached row data already rendered.
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshSelected = async () => {
    if (!selected) return null;
    try {
      const detail = await affiliateBridge.getPartnerApplication(selected.id);
      if (detail) setSelected(detail);
      return detail ?? selected;
    } catch {
      return selected;
    }
  };

  const refreshAll = () => {
    loadList();
    loadCounts();
  };

  const exportCsv = () => {
    if (!items.length) return;
    const rows = [
      [
        "submitted_at",
        "first_name",
        "last_name",
        "phone_masked",
        "national_id_masked",
        "bank",
        "social",
        "status",
      ],
      ...items.map((i) => [
        i.submitted_at ?? i.created_at,
        i.legal_first_name,
        i.legal_last_name,
        "—",
        i.national_id_masked,
        i.bank_name,
        i.social_platform ?? "",
        i.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kyc-applications-${tab}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.floor(offset / pageSize) + 1;

  return (
    <AdminLayout>
      <TooltipProvider>
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold">KYC Review Queue</h1>
              <p className="text-sm text-muted-foreground">
                Review and act on partner applications submitted via the Main app.
              </p>
            </div>
          </div>

          <Card className="p-4 space-y-4">
            <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
              <TabsList className="h-auto flex flex-wrap gap-1 bg-muted/50">
                {TABS.map((t) => (
                  <TabsTrigger key={t.key} value={t.key} className="data-[state=active]:bg-background">
                    {t.label}
                    <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {counts[t.key]}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[260px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search name, phone, or last 4 of national ID"
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onSearch()}
                />
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("font-normal", !dateFrom && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateFrom ? format(dateFrom, "MMM d, yyyy") : "From"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("font-normal", !dateTo && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateTo ? format(dateTo, "MMM d, yyyy") : "To"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={dateTo} onSelect={setDateTo} className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>

              <Button variant="outline" onClick={onSearch}>
                Apply
              </Button>
              <Button variant="outline" onClick={exportCsv} disabled={!items.length}>
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </Button>
            </div>

            <div className="rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Applicant</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Social</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-32 text-center">
                        <Loader2 className="h-5 w-5 animate-spin inline text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : error ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-32 text-center text-sm text-destructive">
                        {error}
                      </TableCell>
                    </TableRow>
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-48">
                        <div className="flex flex-col items-center justify-center text-center gap-2 text-muted-foreground">
                          <Inbox className="h-8 w-8" />
                          <p className="font-medium text-foreground">ยังไม่มีผู้สมัคร Partner</p>
                          <p className="text-sm">เมื่อมีผู้สมัครผ่าน MAIN App จะแสดงที่นี่</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((row) => (
                      <TableRow key={row.id} className="cursor-pointer" onClick={() => onSelectRow(row)}>
                        <TableCell>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-sm">
                                {row.submitted_at
                                  ? formatDistanceToNow(new Date(row.submitted_at), { addSuffix: true })
                                  : "—"}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {row.submitted_at ? format(new Date(row.submitted_at), "PPpp") : "Not submitted"}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {row.legal_first_name} {row.legal_last_name}
                          </div>
                          <div className="text-xs text-muted-foreground">ID: {row.national_id_masked}</div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm font-mono">••• {row.bank_account_masked.slice(-4)}</span>
                        </TableCell>
                        <TableCell>
                          {row.social_platform ? (
                            <Badge variant="outline" className="capitalize">
                              {row.social_platform}
                              {row.follower_count != null && (
                                <span className="ml-1 text-muted-foreground">
                                  · {Intl.NumberFormat().format(row.follower_count)}
                                </span>
                              )}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-muted-foreground text-sm">—</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn("capitalize border", STATUS_STYLES[row.status])}>
                            {row.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-muted-foreground text-sm">Unassigned</span>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => onSelectRow(row)}>Open detail</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <span>Rows per page</span>
                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setOffset(0); }}>
                  <SelectTrigger className="w-20 h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[25, 50, 100].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span>· {total} total</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - pageSize))}
                >
                  Previous
                </Button>
                <span className="text-muted-foreground">
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setOffset(offset + pageSize)}
                >
                  Next
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto p-0">
            <SheetHeader className="px-6 py-4 border-b">
              <SheetTitle>Application Detail</SheetTitle>
            </SheetHeader>
            {detailLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : selected ? (
              <KycDetailDrawer
                application={selected}
                onRefresh={refreshSelected}
                onActionComplete={() => {
                  setDrawerOpen(false);
                  refreshAll();
                }}
              />
            ) : null}
          </SheetContent>
        </Sheet>
      </TooltipProvider>
    </AdminLayout>
  );
}
