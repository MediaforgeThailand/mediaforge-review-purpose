import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  Zap,
  Clock,
  UserPlus,
  Search,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import { affiliateBridge } from "@/lib/affiliateBridge";

type CommissionState = "holding" | "available" | "paid" | "refunded";

type CommissionRow = {
  commission_id: string;
  referral_id: string;
  referred_user_email: string;
  amount_thb: number;
  state: CommissionState;
  source: string;
  stripe_event_id: string | null;
  hold_until: string | null;
  created_at: string;
  released_at: string | null;
  paid_at: string | null;
  refunded_at: string | null;
};

const STATE_VARIANT: Record<CommissionState, string> = {
  holding: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  available: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  paid: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
  refunded: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
};

function fmtDate(value: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("th-TH");
  } catch {
    return value;
  }
}

export default function AffiliateDebugPage() {
  // Fast-forward
  const [targetUserId, setTargetUserId] = useState("");
  const [ffLoading, setFfLoading] = useState<"all" | "user" | null>(null);

  // Timeline
  const [timelineUserId, setTimelineUserId] = useState("");
  const [timelineData, setTimelineData] = useState<CommissionRow[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  // Create referral
  const [partnerUserId, setPartnerUserId] = useState("");
  const [referredEmail, setReferredEmail] = useState("");
  const [createLoading, setCreateLoading] = useState(false);

  const handleFastForward = async (scope: "all" | "user") => {
    if (scope === "user" && !targetUserId.trim()) {
      toast.error("กรุณาใส่ user_id");
      return;
    }
    setFfLoading(scope);
    try {
      const res = await affiliateBridge.debugFastForwardCommissions(
        scope === "user" ? targetUserId.trim() : null,
      );
      toast.success(
        `✅ Updated hold_until: ${res.commissions_updated} | Released: ${res.commissions_released}`,
      );
    } catch (e: any) {
      toast.error(e?.message ?? "Fast-forward failed");
    } finally {
      setFfLoading(null);
    }
  };

  const handleLoadTimeline = async () => {
    if (!timelineUserId.trim()) {
      toast.error("กรุณาใส่ user_id");
      return;
    }
    setTimelineLoading(true);
    try {
      const res = await affiliateBridge.debugCommissionTimeline(
        timelineUserId.trim(),
      );
      const rows = res.commissions ?? [];
      setTimelineData(rows);
      toast.success(`โหลด ${rows.length} commissions`);
    } catch (e: any) {
      toast.error(e?.message ?? "Load timeline failed");
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleCreateReferral = async () => {
    if (!partnerUserId.trim() || !referredEmail.trim()) {
      toast.error("ต้องใส่ทั้ง partner_user_id และ referred_email");
      return;
    }
    setCreateLoading(true);
    try {
      const res = await affiliateBridge.debugCreateTestReferral(
        partnerUserId.trim(),
        referredEmail.trim(),
      );
      toast.success(
        `✅ Referral created: referred_user=${res.referred_user_id.slice(0, 8)}…`,
      );
      setReferredEmail("");
    } catch (e: any) {
      toast.error(e?.message ?? "Create referral failed");
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Affiliate Debug Panel
          </h1>
          <p className="text-muted-foreground mt-1">
            E2E testing tools — bypass pg_cron + time gates สำหรับ QA
          </p>
        </div>

        {/* Warning */}
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>⚠️ Debug Tools (Admin Only)</AlertTitle>
          <AlertDescription>
            หน้านี้ bypass time gates และแก้ไข data ตรงๆ ใช้ใน dev/staging เท่านั้น —
            ทุก action ถูก log ลง <code>affiliate_audit_log</code>
          </AlertDescription>
        </Alert>

        {/* Section 1: Fast-Forward */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-yellow-500" />
              Fast-Forward Commissions
            </CardTitle>
            <CardDescription>
              ตั้ง hold_until = now() − 1h แล้ว trigger release_commission() ทันที →
              ย้าย commission จาก holding → available
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Button
                variant="destructive"
                onClick={() => handleFastForward("all")}
                disabled={ffLoading !== null}
              >
                {ffLoading === "all" && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                🚀 Fast-Forward ALL Users
              </Button>
            </div>

            <div className="flex items-end gap-3">
              <div className="flex-1 space-y-2">
                <Label htmlFor="ff-user-id">
                  Partner User ID (fast-forward เฉพาะคน)
                </Label>
                <Input
                  id="ff-user-id"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="uuid…"
                />
              </div>
              <Button
                onClick={() => handleFastForward("user")}
                disabled={ffLoading !== null}
              >
                {ffLoading === "user" && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Fast-Forward User
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-blue-500" />
              Commission Timeline
            </CardTitle>
            <CardDescription>
              ดู lifecycle เต็มของ commission ทั้งหมดของ partner user คนนึง
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-3">
              <div className="flex-1 space-y-2">
                <Label htmlFor="tl-user-id">Partner User ID</Label>
                <Input
                  id="tl-user-id"
                  value={timelineUserId}
                  onChange={(e) => setTimelineUserId(e.target.value)}
                  placeholder="uuid…"
                />
              </div>
              <Button onClick={handleLoadTimeline} disabled={timelineLoading}>
                {timelineLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-2 h-4 w-4" />
                )}
                Load Timeline
              </Button>
            </div>

            {timelineData.length > 0 && (
              <div className="border rounded-md overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Referred User</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>State</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Hold Until</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Released</TableHead>
                      <TableHead>Paid</TableHead>
                      <TableHead>Refunded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {timelineData.map((row) => (
                      <TableRow key={row.commission_id}>
                        <TableCell>{row.referred_user_email || "—"}</TableCell>
                        <TableCell>
                          ฿{Number(row.amount_thb).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={STATE_VARIANT[row.state]}
                          >
                            {row.state}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">{row.source}</TableCell>
                        <TableCell className="text-xs">
                          {fmtDate(row.hold_until)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {fmtDate(row.created_at)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {fmtDate(row.released_at)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {fmtDate(row.paid_at)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {fmtDate(row.refunded_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 3: Create Test Referral */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-green-500" />
              Create Test Referral
            </CardTitle>
            <CardDescription>
              Seed synthetic click + referral ระหว่าง partner กับ user (ข้าม /track-click flow).
              ใช้เมื่อต้องการ test accrue_commission โดยไม่ต้องเปิด incognito + click link จริง
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="partner-id">
                Partner User ID (ต้องมี active affiliate_link)
              </Label>
              <Input
                id="partner-id"
                value={partnerUserId}
                onChange={(e) => setPartnerUserId(e.target.value)}
                placeholder="uuid…"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="referred-email">
                Referred User Email (ต้องมี account อยู่แล้ว)
              </Label>
              <Input
                id="referred-email"
                type="email"
                value={referredEmail}
                onChange={(e) => setReferredEmail(e.target.value)}
                placeholder="test-referred@example.com"
              />
            </div>
            <Button onClick={handleCreateReferral} disabled={createLoading}>
              {createLoading && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Create Referral
            </Button>
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Links</CardTitle>
            <CardDescription>ไปที่หน้าอื่นของ affiliate system</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {[
              { href: "/kyc", label: "KYC Review" },
              { href: "/partners", label: "Partners" },
              { href: "/payouts", label: "Payouts" },
              { href: "/fraud", label: "Fraud Alerts" },
              { href: "/commissions", label: "Commission Log" },
              { href: "/audit", label: "Audit Logs" },
            ].map((l) => (
              <Button key={l.href} asChild variant="outline" size="sm">
                <Link to={l.href}>{l.label}</Link>
              </Button>
            ))}
          </CardContent>
        </Card>

        {/* Stripe Test Cards */}
        <Card>
          <CardHeader>
            <CardTitle>🧪 Stripe Test Cards</CardTitle>
            <CardDescription>ไว้ใช้ใน test mode ของ Stripe</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm font-mono">
            <p><strong>4242 4242 4242 4242</strong> — Success (any future CVC/date)</p>
            <p><strong>4000 0025 0000 3155</strong> — Requires 3D Secure authentication</p>
            <p><strong>4000 0000 0000 9995</strong> — Insufficient funds</p>
            <p><strong>4000 0000 0000 0341</strong> — Succeeds but dispute later</p>
            <p className="pt-2 font-sans">
              <a
                href="https://docs.stripe.com/testing"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                → Stripe Testing Docs
              </a>
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
