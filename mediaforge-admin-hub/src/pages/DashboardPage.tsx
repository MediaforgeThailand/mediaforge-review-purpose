import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, CreditCard, Link2, ScrollText, ShieldCheck, ArrowRight, ShieldAlert,
} from "lucide-react";
import { adminApi } from "@/lib/adminApi";
import { affiliateBridge, type AffiliateAnalytics } from "@/lib/affiliateBridge";
import { partnersBridge } from "@/lib/partnersBridge";

export default function DashboardPage() {
  const [stats, setStats] = useState({ users: 0, plans: 0, demoLinks: 0, logs: 0 });
  const [pendingKyc, setPendingKyc] = useState<number | null>(null);
  const [fraudCounts, setFraudCounts] = useState<{
    open: number; critical: number; high: number; medium: number; low: number;
  } | null>(null);

  useEffect(() => {
    adminApi<{ users: number; plans: number; demoLinks: number; logs: number }>("dashboard_stats")
      .then(setStats)
      .catch(console.error);

    affiliateBridge
      .getAffiliateAnalytics()
      .then((a: AffiliateAnalytics) => setPendingKyc(a.pending_applications ?? 0))
      .catch(() => setPendingKyc(0));

    partnersBridge
      .listFraudFlags({ status: "open", limit: 1 })
      .then((res) => setFraudCounts(res.counts))
      .catch(() => setFraudCounts({ open: 0, critical: 0, high: 0, medium: 0, low: 0 }));
  }, []);

  const cards = [
    { title: "Total Users", value: stats.users, icon: Users, color: "text-primary" },
    { title: "Active Plans", value: stats.plans, icon: CreditCard, color: "text-success" },
    { title: "Demo Links", value: stats.demoLinks, icon: Link2, color: "text-warning" },
    { title: "Audit Entries", value: stats.logs, icon: ScrollText, color: "text-info" },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-muted-foreground">Overview of MediaForge operations</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Link to="/kyc?tab=pending" className="block">
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  Pending KYC Applications
                </CardTitle>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {pendingKyc === null ? "—" : pendingKyc}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Click to review submitted partner applications
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link to="/fraud-alerts" className="block">
            <Card className="hover:border-destructive/50 transition-colors h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-destructive" />
                  Fraud Alerts
                </CardTitle>
                {fraudCounts && fraudCounts.critical > 0 && (
                  <Badge variant="destructive">{fraudCounts.critical} critical</Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {fraudCounts === null ? "—" : `${fraudCounts.open} open`}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {fraudCounts
                    ? `${fraudCounts.high} high · ${fraudCounts.medium} medium · ${fraudCounts.low} low`
                    : "Loading…"}
                </p>
                <Button variant="link" size="sm" className="px-0 mt-1 h-auto" asChild>
                  <span>Triage now →</span>
                </Button>
              </CardContent>
            </Card>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <Card key={c.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{c.title}</CardTitle>
                <c.icon className={`h-4 w-4 ${c.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{c.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
