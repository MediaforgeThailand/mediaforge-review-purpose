import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Copy, Link2, Loader2, AlertTriangle, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/adminApi";

const CREDIT_PRESETS = [
  { value: "3000", label: "3,000 credits" },
  { value: "5000", label: "5,000 credits" },
  { value: "10000", label: "10,000 credits" },
  { value: "25000", label: "25,000 credits" },
  { value: "50000", label: "50,000 credits" },
];

const DAILY_LINK_LIMIT = 30;

function generateToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "mf-demo-";
  for (let i = 0; i < 8; i++) result += chars[Math.floor(Math.random() * chars.length)];
  return result;
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getStartOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

interface DemoLink {
  id: string;
  token: string;
  credits_budget: number;
  is_active: boolean;
  notes: string | null;
  expires_at: string;
  created_at: string;
  redeemed_at: string | null;
  redeemed_by: string | null;
}

interface DemoBudget {
  total_credits_granted: number;
  max_monthly_credits: number;
}

export default function DemoLinksPage() {
  const { user } = useAuth();
  const [links, setLinks] = useState<DemoLink[]>([]);
  const [credits, setCredits] = useState("5000");
  const [expiryDays, setExpiryDays] = useState("7");
  const [notes, setNotes] = useState("");
  const [generatedLink, setGeneratedLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [budget, setBudget] = useState<DemoBudget>({ total_credits_granted: 0, max_monthly_credits: 100000 });
  const [linksCreatedToday, setLinksCreatedToday] = useState(0);

  const fetchLinks = async () => {
    setFetching(true);
    try {
      const result = await adminApi<{ data: DemoLink[] }>("list_demo_links");
      setLinks(result.data ?? []);
    } catch (err) {
      console.error("Failed to fetch demo links:", err);
    }
    setFetching(false);
  };

  const fetchBudget = async () => {
    try {
      const result = await adminApi<{ data: DemoBudget }>("list_demo_budget", { month: getCurrentMonth() });
      if (result.data) setBudget(result.data);
    } catch (err) {
      console.error("Failed to fetch budget:", err);
    }
  };

  const fetchTodayCount = async () => {
    try {
      const result = await adminApi<{ count: number }>("count_demo_links_today", { start_of_today: getStartOfToday() });
      setLinksCreatedToday(result.count ?? 0);
    } catch (err) {
      console.error("Failed to fetch today count:", err);
    }
  };

  useEffect(() => {
    const refreshData = () => {
      fetchLinks();
      fetchBudget();
      fetchTodayCount();
    };

    refreshData();

    const intervalId = window.setInterval(refreshData, 10000);
    const handleFocus = () => refreshData();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshData();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const budgetUsedPercent = budget.max_monthly_credits > 0
    ? Math.min((budget.total_credits_granted / budget.max_monthly_credits) * 100, 100)
    : 0;
  const budgetRemaining = budget.max_monthly_credits - budget.total_credits_granted;
  const dailyLimitReached = linksCreatedToday >= DAILY_LINK_LIMIT;
  const budgetExceeded = parseInt(credits) > budgetRemaining;
  const canGenerate = !loading && !dailyLimitReached && !budgetExceeded && parseInt(credits) > 0;

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setLoading(true);
    try {
      const token = generateToken();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(expiryDays));
      const creditsNum = parseInt(credits);

      await adminApi("create_demo_link", {
        token,
        credits_budget: creditsNum,
        expires_at: expiresAt.toISOString(),
        notes: notes || null,
        created_by: user?.id,
      });

      await adminApi("upsert_demo_budget", {
        month: getCurrentMonth(),
        credits_to_add: creditsNum,
      });

      // Demo link points to Main app directly
      const link = `https://mediaforge.co/demo?token=${token}&credits=${creditsNum}`;
      setGeneratedLink(link);

      // Audit log on Main DB
      await adminApi("insert_audit_log", {
        action: "generate_demo_link",
        target_table: "demo_links",
        details: { token, credits: creditsNum, expires_in_days: parseInt(expiryDays), notes },
      });

      toast.success("Demo link generated!");
      fetchLinks();
      fetchBudget();
      fetchTodayCount();
    } catch (err: any) {
      toast.error(err.message || "Failed to generate link");
    } finally {
      setLoading(false);
    }
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    toast.success("Link copied!");
  };

  const getStatus = (link: DemoLink) => {
    // Main DB logic: is_active=false + redeemed_by → used
    if (!link.is_active && link.redeemed_by) return "used";
    if (!link.is_active) return "inactive";
    if (new Date(link.expires_at) < new Date()) return "expired";
    return "active";
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Demo Links</h1>
          <p className="text-muted-foreground">Generate one-time demo access links (Main DB)</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Monthly Budget</span>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="text-xl font-bold">
                {budget.total_credits_granted.toLocaleString()} / {budget.max_monthly_credits.toLocaleString()}
              </div>
              <Progress value={budgetUsedPercent} className="mt-2 h-2" />
              <p className="text-xs text-muted-foreground mt-1">
                เหลือ {budgetRemaining.toLocaleString()} credits ({getCurrentMonth()})
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Links วันนี้</span>
                {dailyLimitReached && <AlertTriangle className="h-4 w-4 text-destructive" />}
              </div>
              <div className="text-xl font-bold">
                {linksCreatedToday} / {DAILY_LINK_LIMIT}
              </div>
              <Progress value={(linksCreatedToday / DAILY_LINK_LIMIT) * 100} className="mt-2 h-2" />
              <p className="text-xs text-muted-foreground mt-1">
                {dailyLimitReached ? "ถึงลิมิตแล้ววันนี้" : `เหลือ ${DAILY_LINK_LIMIT - linksCreatedToday} links`}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Active Links</span>
              </div>
              <div className="text-xl font-bold">
                {links.filter(l => getStatus(l) === "active").length}
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                รวมทั้งหมด {links.length} links
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
          <Card>
            <CardHeader><CardTitle className="text-lg">Generate New Link</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Free Credits</Label>
                <Select value={credits} onValueChange={setCredits}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CREDIT_PRESETS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {budgetExceeded && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    เกิน budget เดือนนี้ (เหลือ {budgetRemaining.toLocaleString()})
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Valid for (days)</Label>
                <Input type="number" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)} placeholder="7" min="1" max="30" />
              </div>
              <div className="space-y-2">
                <Label>Notes / Customer Name</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note..." />
              </div>
              <Button onClick={handleGenerate} disabled={!canGenerate} className="w-full">
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
                Generate Demo Link
              </Button>
              {dailyLimitReached && <p className="text-xs text-destructive text-center">⚠️ ถึงลิมิต {DAILY_LINK_LIMIT} links/วัน แล้ว</p>}
              {generatedLink && (
                <div className="rounded-lg bg-muted p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">Generated Link</p>
                  <div className="flex items-center gap-2">
                    <Input value={generatedLink} readOnly className="font-mono text-xs" />
                    <Button size="icon" variant="outline" onClick={() => copyLink(generatedLink)}><Copy className="h-3 w-3" /></Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="border rounded-lg overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Token</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fetching ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                ) : links.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No demo links yet</TableCell></TableRow>
                ) : (
                  links.map((link) => {
                    const status = getStatus(link);
                    return (
                      <TableRow key={link.id}>
                        <TableCell className="font-mono text-xs">{link.token}</TableCell>
                        <TableCell className="font-mono">{link.credits_budget.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={status === "active" ? "default" : "secondary"} className={status === "active" ? "bg-success text-success-foreground" : ""}>
                            {status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{new Date(link.expires_at).toLocaleDateString()}</TableCell>
                        <TableCell className="text-sm max-w-[200px] truncate">{link.notes ?? "—"}</TableCell>
                        <TableCell>
                          <Button size="sm" variant="ghost" onClick={() => copyLink(`https://mediaforge.co/demo?token=${link.token}&credits=${link.credits_budget}`)}>
                            <Copy className="h-3 w-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
