import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Loader2 } from "lucide-react";
import { adminApi } from "@/lib/adminApi";

interface AuditLog {
  id: string;
  admin_user_id: string;
  action: string;
  target_table: string;
  target_user_id: string | null;
  details: any;
  created_at: string;
}

const actionMeta: Record<string, { label: string; className: string }> = {
  grant_credits: { label: "Grant Credits", className: "bg-success text-success-foreground" },
  generate_stripe_link: { label: "Stripe Link", className: "bg-primary text-primary-foreground" },
  generate_demo_link: { label: "Demo Link", className: "bg-warning text-warning-foreground" },
  redeem_code: { label: "Redeem Code", className: "bg-secondary text-secondary-foreground" },
  redeem_code_grant_failed: { label: "Redeem Failed", className: "bg-destructive text-destructive-foreground" },
  create_redemption_code: { label: "Create Code", className: "bg-primary text-primary-foreground" },
  redeem_demo_link: { label: "Redeem Demo", className: "bg-accent text-accent-foreground" },
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      try {
        const result = await adminApi<{ data: AuditLog[] }>("list_audit_logs");
        setLogs(result.data ?? []);
      } catch (err) {
        console.error("Failed to fetch audit logs:", err);
      }
      setLoading(false);
    };
    fetchLogs();
  }, []);

  const filtered = logs.filter((l) => {
    const detailsText = JSON.stringify(l.details ?? {}).toLowerCase();
    const matchSearch =
      (l.action || "").toLowerCase().includes(search.toLowerCase()) ||
      (l.target_table || "").toLowerCase().includes(search.toLowerCase()) ||
      detailsText.includes(search.toLowerCase());
    const matchAction = actionFilter === "all" || l.action === actionFilter;
    return matchSearch && matchAction;
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Audit Logs</h1>
          <p className="text-muted-foreground">History of all admin actions (Main DB)</p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 min-w-[250px]">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="grant_credits">Grant Credits</SelectItem>
              <SelectItem value="generate_stripe_link">Stripe Link</SelectItem>
              <SelectItem value="generate_demo_link">Demo Link</SelectItem>
              <SelectItem value="redeem_code">Redeem Code</SelectItem>
              <SelectItem value="create_redemption_code">Create Code</SelectItem>
              <SelectItem value="redeem_demo_link">Redeem Demo</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="border rounded-lg overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge className={actionMeta[log.action]?.className ?? ""}>
                        {actionMeta[log.action]?.label ?? log.action.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{log.target_table ?? "—"}</TableCell>
                    <TableCell className="text-xs max-w-[400px] truncate font-mono">
                      {JSON.stringify(log.details)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </AdminLayout>
  );
}
