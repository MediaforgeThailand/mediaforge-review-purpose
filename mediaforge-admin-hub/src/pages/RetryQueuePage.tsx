/**
 * Retry Queue admin page (Phase 3 — Admin UI + Sweep + Observability).
 *
 * Surfaces:
 *   - Observability counts (queue by status/provider, dead-letter count, stuck count)
 *   - Active retry jobs (filterable by status + provider) with cancel action
 *   - Dead-letter queue (filterable by provider)
 *   - "Recover stuck" button to manually trigger sweep
 *
 * All endpoints go through admin-api with these actions:
 *   list_retry_jobs, list_retry_dead_letters, cancel_retry_job,
 *   recover_stuck_retry_jobs, get_retry_observability
 */
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2, AlertTriangle, RefreshCw, X, Inbox, Skull,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/adminApi";

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-blue-500/15 text-blue-600 border-blue-500/30",
  processing: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  completed:  "bg-green-500/15 text-green-600 border-green-500/30",
  failed:     "bg-red-500/15 text-red-600 border-red-500/30",
  cancelled:  "bg-muted text-muted-foreground border-border",
};

interface RetryJob {
  id: string;
  flow_run_id: string | null;
  step_index: number | null;
  node_id: string | null;
  provider: string;
  node_type: string | null;
  status: string;
  attempt: number;
  max_attempts: number;
  next_attempt_at: string | null;
  last_error: string | null;
  last_classification: string | null;
  locked_by: string | null;
  lock_expires_at: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface DeadLetter {
  id: string;
  original_job_id: string;
  flow_run_id: string | null;
  step_index: number | null;
  task_type: string | null;
  provider: string;
  final_error: string | null;
  total_attempts: number;
  moved_at: string;
  moved_by: string | null;
}

interface Observability {
  queue: {
    by_status: Record<string, number>;
    by_provider: Record<string, number>;
    total: number;
  };
  dead_letter_total: number;
  stuck_count: number;
}

function fmtTs(s: string | null): string {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleString("en-GB", { hour12: false });
  } catch {
    return s;
  }
}

function truncate(s: string | null, n = 80): string {
  if (!s) return "—";
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

export default function RetryQueuePage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [providerFilter, setProviderFilter] = useState<string>("all");

  const obs = useQuery({
    queryKey: ["retry-observability"],
    queryFn: () => adminApi<Observability>("get_retry_observability"),
    refetchInterval: 30_000,
  });

  const jobs = useQuery({
    queryKey: ["retry-jobs", statusFilter, providerFilter],
    queryFn: () =>
      adminApi<{ jobs: RetryJob[] }>("list_retry_jobs", {
        status: statusFilter === "all" ? undefined : statusFilter,
        provider: providerFilter === "all" ? undefined : providerFilter,
        limit: 200,
      }),
  });

  const dlq = useQuery({
    queryKey: ["retry-dlq", providerFilter],
    queryFn: () =>
      adminApi<{ dead_letters: DeadLetter[] }>("list_retry_dead_letters", {
        provider: providerFilter === "all" ? undefined : providerFilter,
        limit: 200,
      }),
  });

  const cancelMut = useMutation({
    mutationFn: (job_id: string) => adminApi<{ success: boolean }>("cancel_retry_job", { job_id }),
    onSuccess: () => {
      toast.success("Job cancelled");
      qc.invalidateQueries({ queryKey: ["retry-jobs"] });
      qc.invalidateQueries({ queryKey: ["retry-observability"] });
    },
    onError: (err: any) => toast.error(err?.message ?? "Failed to cancel job"),
  });

  const recoverMut = useMutation({
    mutationFn: () => adminApi<{ success: boolean; recovered: any[] }>(
      "recover_stuck_retry_jobs",
      { stuck_after_minutes: 5 },
    ),
    onSuccess: (data) => {
      const n = (data as any)?.recovered?.length ?? 0;
      toast.success(n === 0 ? "No stuck jobs found" : `Recovered ${n} stuck job(s)`);
      qc.invalidateQueries({ queryKey: ["retry-jobs"] });
      qc.invalidateQueries({ queryKey: ["retry-observability"] });
    },
    onError: (err: any) => toast.error(err?.message ?? "Recover failed"),
  });

  const providerOptions = useMemo(() => {
    const set = new Set<string>();
    (jobs.data?.jobs ?? []).forEach((j) => set.add(j.provider));
    (dlq.data?.dead_letters ?? []).forEach((d) => set.add(d.provider));
    return ["all", ...Array.from(set).sort()];
  }, [jobs.data, dlq.data]);

  return (
    <AdminLayout>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Retry Queue</h1>
            <p className="text-sm text-muted-foreground">
              Monitor in-flight provider retries, recover stuck jobs, and inspect the dead-letter queue.
            </p>
          </div>
          <Button
            onClick={() => recoverMut.mutate()}
            disabled={recoverMut.isPending}
            variant="outline"
            size="sm"
          >
            {recoverMut.isPending
              ? <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              : <RefreshCw className="w-4 h-4 mr-2" />}
            Recover stuck (5m+)
          </Button>
        </div>

        {/* Observability cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total in queue</CardTitle></CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">
                {obs.isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : obs.data?.queue.total ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Pending</CardTitle></CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-blue-600">
                {obs.data?.queue.by_status.pending ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Stuck (lock expired)</CardTitle></CardHeader>
            <CardContent>
              <div className={`text-2xl font-semibold ${(obs.data?.stuck_count ?? 0) > 0 ? "text-amber-600" : ""}`}>
                {obs.data?.stuck_count ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Dead-lettered</CardTitle></CardHeader>
            <CardContent>
              <div className={`text-2xl font-semibold ${(obs.data?.dead_letter_total ?? 0) > 0 ? "text-red-600" : ""}`}>
                {obs.data?.dead_letter_total ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* By-provider breakdown */}
        {obs.data && Object.keys(obs.data.queue.by_provider).length > 0 && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">By provider (queue)</CardTitle></CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {Object.entries(obs.data.queue.by_provider).map(([p, n]) => (
                  <Badge key={p} variant="outline" className="text-xs">
                    {p}: {n}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="active" className="w-full">
          <TabsList>
            <TabsTrigger value="active">
              <Inbox className="w-4 h-4 mr-2" />
              Active queue
            </TabsTrigger>
            <TabsTrigger value="dlq">
              <Skull className="w-4 h-4 mr-2" />
              Dead-letter
            </TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="space-y-3">
            <div className="flex items-center gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={providerFilter} onValueChange={setProviderFilter}>
                <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {providerOptions.map((p) => (
                    <SelectItem key={p} value={p}>{p === "all" ? "All providers" : p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" variant="ghost" onClick={() => jobs.refetch()} disabled={jobs.isFetching}>
                {jobs.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              </Button>
            </div>

            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Provider / Node</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Attempts</TableHead>
                    <TableHead>Next attempt</TableHead>
                    <TableHead>Last error</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.isLoading && (
                    <TableRow><TableCell colSpan={7} className="text-center py-8">
                      <Loader2 className="w-5 h-5 mx-auto animate-spin" />
                    </TableCell></TableRow>
                  )}
                  {jobs.error && (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-red-600">
                      <AlertTriangle className="w-4 h-4 inline mr-1" />
                      {(jobs.error as Error).message}
                    </TableCell></TableRow>
                  )}
                  {!jobs.isLoading && !jobs.error && (jobs.data?.jobs ?? []).length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No jobs match the current filter.
                    </TableCell></TableRow>
                  )}
                  {(jobs.data?.jobs ?? []).map((j) => (
                    <TableRow key={j.id}>
                      <TableCell className="font-mono text-[11px]">
                        <div>{j.id.slice(0, 8)}…</div>
                        <div className="text-muted-foreground">flow {j.flow_run_id?.slice(0, 8) ?? "—"}…</div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{j.provider}</div>
                        <div className="text-muted-foreground">{j.node_type ?? "—"}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STATUS_COLORS[j.status] ?? ""}>
                          {j.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {j.attempt}/{j.max_attempts}
                      </TableCell>
                      <TableCell className="text-xs">{fmtTs(j.next_attempt_at)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground" title={j.last_error ?? ""}>
                        {truncate(j.last_error)}
                      </TableCell>
                      <TableCell className="text-right">
                        {(j.status === "pending" || j.status === "processing") && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cancelMut.mutate(j.id)}
                            disabled={cancelMut.isPending}
                          >
                            <X className="w-3.5 h-3.5 mr-1" /> Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="dlq" className="space-y-3">
            <div className="flex items-center gap-2">
              <Select value={providerFilter} onValueChange={setProviderFilter}>
                <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {providerOptions.map((p) => (
                    <SelectItem key={p} value={p}>{p === "all" ? "All providers" : p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" variant="ghost" onClick={() => dlq.refetch()} disabled={dlq.isFetching}>
                {dlq.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              </Button>
            </div>

            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Original job</TableHead>
                    <TableHead>Provider / Task</TableHead>
                    <TableHead>Total attempts</TableHead>
                    <TableHead>Final error</TableHead>
                    <TableHead>Moved at</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dlq.isLoading && (
                    <TableRow><TableCell colSpan={5} className="text-center py-8">
                      <Loader2 className="w-5 h-5 mx-auto animate-spin" />
                    </TableCell></TableRow>
                  )}
                  {!dlq.isLoading && (dlq.data?.dead_letters ?? []).length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No dead-lettered jobs.
                    </TableCell></TableRow>
                  )}
                  {(dlq.data?.dead_letters ?? []).map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-[11px]">
                        <div>{d.original_job_id.slice(0, 8)}…</div>
                        <div className="text-muted-foreground">flow {d.flow_run_id?.slice(0, 8) ?? "—"}…</div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{d.provider}</div>
                        <div className="text-muted-foreground">{d.task_type ?? "—"}</div>
                      </TableCell>
                      <TableCell className="text-xs">{d.total_attempts}</TableCell>
                      <TableCell className="text-xs text-muted-foreground" title={d.final_error ?? ""}>
                        {truncate(d.final_error)}
                      </TableCell>
                      <TableCell className="text-xs">{fmtTs(d.moved_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
