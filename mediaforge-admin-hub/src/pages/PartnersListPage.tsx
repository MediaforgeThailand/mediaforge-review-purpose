import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Loader2, Search, ExternalLink, AlertCircle } from "lucide-react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import partnersBridge, {
  type PartnerListItem,
  type PartnerListStatus,
} from "@/lib/partnersBridge";

const PAGE_SIZE = 25;

function formatTHB(n: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(n);
}

function StatusBadge({ row }: { row: PartnerListItem }) {
  if (row.suspended_at) {
    return <Badge variant="destructive">suspended</Badge>;
  }
  return (
    <Badge variant="outline" className="border-success/30 bg-success/10 text-success">
      active
    </Badge>
  );
}

function TierBadge({ tier }: { tier: string }) {
  return (
    <Badge variant="secondary" className="capitalize">
      {tier}
    </Badge>
  );
}

export default function PartnersListPage() {
  const [status, setStatus] = useState<PartnerListStatus>("all");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(0);

  const offset = page * PAGE_SIZE;

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["partners-list", status, search, page],
    queryFn: () =>
      partnersBridge.listPartners({
        status,
        search: search || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const initials = useMemo(
    () => (name: string | null) =>
      (name ?? "?")
        .split(/\s+/)
        .map((s) => s[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase(),
    [],
  );

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Partners</h1>
            <p className="text-sm text-muted-foreground">
              Approved affiliate partners directory.
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {total} total
          </Badge>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setSearch(searchInput.trim());
                      setPage(0);
                    }
                  }}
                  className="pl-9"
                />
              </div>
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v as PartnerListStatus);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="default"
                onClick={() => {
                  setSearch(searchInput.trim());
                  setPage(0);
                }}
              >
                Apply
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
                <p className="font-medium text-foreground">No partners found</p>
                <p className="text-sm">
                  No approved partners match the current filters. Approve a KYC
                  application from the queue to create one.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link to="/kyc">Go to KYC Queue</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partner</TableHead>
                        <TableHead>Tier</TableHead>
                        <TableHead>Rate</TableHead>
                        <TableHead className="text-right">Lifetime ฿</TableHead>
                        <TableHead className="text-right">Refs</TableHead>
                        <TableHead className="text-right">Paying</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Joined</TableHead>
                        <TableHead className="w-[80px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((row) => (
                        <TableRow key={row.user_id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                {row.avatar_url ? (
                                  <AvatarImage src={row.avatar_url} />
                                ) : null}
                                <AvatarFallback className="text-xs">
                                  {initials(row.display_name ?? row.email)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {row.display_name ?? "—"}
                                </div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {row.email ?? row.user_id.slice(0, 8)}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <TierBadge tier={row.tier} />
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {(row.commission_rate * 100).toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {formatTHB(row.lifetime_commission_thb)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {row.referrals_total}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {row.referrals_paying}
                          </TableCell>
                          <TableCell>
                            <StatusBadge row={row} />
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(row.created_at).toLocaleDateString("th-TH")}
                          </TableCell>
                          <TableCell>
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/partners/${row.user_id}`}>
                                View <ExternalLink className="ml-1 h-3 w-3" />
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
                          onClick={(e) => {
                            e.preventDefault();
                            if (page > 0) setPage(page - 1);
                          }}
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
