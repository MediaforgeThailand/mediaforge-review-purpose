import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import { AdminLayout } from "@/components/AdminLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search, Loader2, User as UserIcon, Coins, Activity,
  CreditCard, Mail, AlertCircle, ShieldCheck, Ban, Workflow,
} from "lucide-react";
import { toast } from "sonner";

interface UserHistory {
  profile: {
    user_id: string;
    email: string;
    created_at: string;
    subscription_status: string | null;
    current_plan_name: string | null;
    stripe_customer_id: string | null;
    is_official: boolean | null;
    banned: boolean | null;
  } | null;
  credits: {
    balance: number;
    total_purchased: number;
    total_used: number;
  } | null;
  transactions: Array<{
    id: string;
    amount: number;
    type: string;
    description: string | null;
    created_at: string;
  }>;
  flow_runs: Array<{
    id: string;
    flow_name: string | null;
    status: string;
    cost: number | null;
    created_at: string;
  }>;
}

export default function UserDeepDivePage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["user-history", activeQuery],
    queryFn: () => adminApi<UserHistory>("get_user_history", { user_id: activeQuery }),
    enabled: !!activeQuery,
    retry: false,
  });

  const manageMutation = useMutation({
    mutationFn: (vars: { user_id: string; is_official: boolean; banned: boolean; target_email: string }) =>
      adminApi("admin_manage_user", vars),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["user-history", activeQuery] });
      toast.success("User updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSearch = () => {
    const q = search.trim();
    if (!q) return toast.error("Enter an email or user ID");
    setActiveQuery(q);
  };

  const profile = data?.profile;
  const credits = data?.credits;

  const toggleOfficial = (next: boolean) => {
    if (!profile) return;
    manageMutation.mutate({
      user_id: profile.user_id,
      is_official: next,
      banned: !!profile.banned,
      target_email: profile.email,
    });
  };

  const toggleBanned = (next: boolean) => {
    if (!profile) return;
    manageMutation.mutate({
      user_id: profile.user_id,
      is_official: !!profile.is_official,
      banned: next,
      target_email: profile.email,
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <UserIcon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">User Deep Dive</h1>
            <p className="text-xs text-muted-foreground">
              Inspect a user's profile, credits, transactions, and flow runs
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="rounded-xl border border-border bg-card p-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="User ID or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-9"
            />
          </div>
          <Button onClick={handleSearch} disabled={isFetching} className="gap-2">
            {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </Button>
        </div>

        {!activeQuery && (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
            <UserIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Search for a user to view detailed insights</p>
          </div>
        )}

        {isLoading && activeQuery && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {activeQuery && !isLoading && !profile && (
          <div className="rounded-xl border border-warning/20 bg-warning/5 p-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-warning mt-0.5" />
            <div>
              <p className="text-sm font-medium text-warning">User not found</p>
              <p className="text-xs text-warning/80 mt-0.5">
                No user matches "{activeQuery}" on the Main DB.
              </p>
            </div>
          </div>
        )}

        {profile && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5 text-xs">
                    <Mail className="w-3 h-3" /> Email
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-mono truncate">{profile.email}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Joined {new Date(profile.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5 text-xs">
                    <Coins className="w-3 h-3" /> Credit Balance
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-success">
                    {(credits?.balance ?? 0).toLocaleString()}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Used {(credits?.total_used ?? 0).toLocaleString()} / Bought {(credits?.total_purchased ?? 0).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5 text-xs">
                    <CreditCard className="w-3 h-3" /> Subscription
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm font-medium">{profile.current_plan_name ?? "—"}</p>
                  <Badge
                    variant="outline"
                    className={
                      profile.subscription_status === "active"
                        ? "mt-1 bg-success/10 text-success border-success/20"
                        : "mt-1 bg-muted text-muted-foreground"
                    }
                  >
                    {profile.subscription_status ?? "inactive"}
                  </Badge>
                </CardContent>
              </Card>
            </div>

            {/* Admin Controls */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Admin Controls</CardTitle>
                <CardDescription className="text-xs">
                  Changes are logged in audit logs and reflected on the Main Web immediately.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/30">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-info" />
                    <div>
                      <p className="text-sm font-medium">Official Account</p>
                      <p className="text-[11px] text-muted-foreground">
                        Display the verified badge across the platform
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={!!profile.is_official}
                    disabled={manageMutation.isPending}
                    onCheckedChange={toggleOfficial}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/30">
                  <div className="flex items-center gap-3">
                    <Ban className="w-5 h-5 text-destructive" />
                    <div>
                      <p className="text-sm font-medium">Ban User</p>
                      <p className="text-[11px] text-muted-foreground">
                        Block all access to the Main Web and ERP for this user
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={!!profile.banned}
                    disabled={manageMutation.isPending}
                    onCheckedChange={toggleBanned}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Tabs */}
            <Tabs defaultValue="flows" className="space-y-4">
              <TabsList>
                <TabsTrigger value="flows" className="gap-2">
                  <Workflow className="w-3.5 h-3.5" /> Flow Runs
                </TabsTrigger>
                <TabsTrigger value="transactions" className="gap-2">
                  <Coins className="w-3.5 h-3.5" /> Transactions
                </TabsTrigger>
              </TabsList>

              <TabsContent value="flows">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Recent flow runs</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {(data?.flow_runs?.length ?? 0) === 0 ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">No flow runs</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-xs">Flow</TableHead>
                            <TableHead className="text-xs">Status</TableHead>
                            <TableHead className="text-xs text-right">Cost</TableHead>
                            <TableHead className="text-xs text-right">When</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data!.flow_runs.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell className="text-xs">{r.flow_name ?? "—"}</TableCell>
                              <TableCell className="text-xs">
                                <Badge
                                  variant="outline"
                                  className={
                                    r.status === "succeeded"
                                      ? "bg-success/10 text-success border-success/20"
                                      : r.status === "failed"
                                      ? "bg-destructive/10 text-destructive border-destructive/20"
                                      : "bg-muted text-muted-foreground"
                                  }
                                >
                                  {r.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-right font-mono">{r.cost ?? "—"}</TableCell>
                              <TableCell className="text-xs text-right text-muted-foreground">
                                {new Date(r.created_at).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="transactions">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Credit transactions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {(data?.transactions?.length ?? 0) === 0 ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">No transactions</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-xs">Type</TableHead>
                            <TableHead className="text-xs">Description</TableHead>
                            <TableHead className="text-xs text-right">Amount</TableHead>
                            <TableHead className="text-xs text-right">When</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data!.transactions.map((t) => (
                            <TableRow key={t.id}>
                              <TableCell className="text-xs">
                                <Badge variant="outline" className="text-[10px]">{t.type}</Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {t.description ?? "—"}
                              </TableCell>
                              <TableCell className={`text-xs text-right font-mono font-semibold ${t.amount >= 0 ? "text-success" : "text-destructive"}`}>
                                {t.amount >= 0 ? "+" : ""}{t.amount}
                              </TableCell>
                              <TableCell className="text-xs text-right text-muted-foreground">
                                {new Date(t.created_at).toLocaleString()}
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
          </>
        )}
      </div>
    </AdminLayout>
  );
}
