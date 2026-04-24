import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Search, Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/adminApi";

interface UserRow {
  user_id: string;
  email: string;
  display_name: string | null;
  subscription_status: string | null;
  balance: number;
  total_purchased: number;
  total_used: number;
}

export default function UserManagementPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [grantModal, setGrantModal] = useState<UserRow | null>(null);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [granting, setGranting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const result = await adminApi<{ data: any[] }>("list_users");
      const normalized: UserRow[] = (result.data ?? []).map((u: any) => {
        const credits = u.credits ?? {};
        return {
          user_id: u.user_id,
          email: u.email ?? u.user_email ?? u.profile_email ?? "",
          display_name: u.display_name ?? null,
          subscription_status: u.subscription_status ?? null,
          balance: Number(u.balance ?? credits.balance ?? 0),
          total_purchased: Number(u.total_purchased ?? credits.total_purchased ?? 0),
          total_used: Number(u.total_used ?? credits.total_used ?? 0),
        };
      });
      setUsers(normalized);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      (u.email || "").toLowerCase().includes(q) ||
      (u.display_name || "").toLowerCase().includes(q)
    );
  });

  const handleGrantCredits = async () => {
    if (!grantModal || !creditAmount) return;
    setGranting(true);
    try {
      await adminApi("grant_credits", {
        user_id: grantModal.user_id,
        amount: parseInt(creditAmount),
        source_type: "admin_adjustment",
        description: creditReason || `Manual grant by admin`,
      });

      // Audit log on Main DB
      await adminApi("insert_audit_log", {
        action: "grant_credits",
        target_table: "user_credits",
        target_user_id: grantModal.user_id,
        details: { amount: parseInt(creditAmount), reason: creditReason, target_email: grantModal.email },
      });

      toast.success("Credits granted successfully!");
      setGrantModal(null);
      setCreditAmount("");
      setCreditReason("");
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "Failed to grant credits");
    } finally {
      setGranting(false);
    }
  };

  const statusColor = (s: string | null) => {
    if (s === "professional") return "default";
    if (s === "agency") return "default";
    return "secondary";
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">User Management</h1>
          <p className="text-muted-foreground">Manage users and credit balances (Main DB)</p>
        </div>

        <div className="flex items-center gap-2 max-w-sm">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by email or name..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="border rounded-lg overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Purchased</TableHead>
                <TableHead className="text-right">Used</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No users found</TableCell></TableRow>
              ) : (
                filtered.map((u) => (
                  <TableRow key={u.user_id}>
                    <TableCell className="text-sm">
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {u.display_name || <span className="text-muted-foreground italic">Unnamed</span>}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {u.email || u.user_id.slice(0, 8) + "…"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusColor(u.subscription_status)}>
                        {u.subscription_status ?? "free"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{(u.balance ?? 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono">{(u.total_purchased ?? 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono">{(u.total_used ?? 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setGrantModal(u)}>
                        <Gift className="h-3 w-3 mr-1" /> Grant
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={!!grantModal} onOpenChange={() => setGrantModal(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Grant Credits</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Granting credits to <span className="font-mono font-medium text-foreground">{grantModal?.email}</span>
            </p>
            <div className="space-y-2">
              <Label>Credit Amount</Label>
              <Input type="number" placeholder="e.g. 5000" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea placeholder="e.g. Demo credit grant for trial" value={creditReason} onChange={(e) => setCreditReason(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGrantModal(null)}>Cancel</Button>
            <Button onClick={handleGrantCredits} disabled={granting || !creditAmount}>
              {granting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Grant Credits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
