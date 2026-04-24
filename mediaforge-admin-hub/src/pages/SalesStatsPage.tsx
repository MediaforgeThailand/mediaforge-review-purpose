import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Users, DollarSign, Award } from "lucide-react";

export default function SalesStatsPage() {
  const mockStats = [
    { label: "ยอดขายเดือนนี้", value: "฿0", icon: DollarSign, hint: "Coming soon" },
    { label: "Commission สะสม", value: "฿0", icon: TrendingUp, hint: "Coming soon" },
    { label: "ลูกค้าใหม่", value: "0", icon: Users, hint: "Coming soon" },
    { label: "Sales Rank", value: "—", icon: Award, hint: "Coming soon" },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Sales Stats</h1>
            <p className="text-sm text-muted-foreground">
              ยอดขาย commission และ performance ของทีม sales
            </p>
          </div>
          <Badge variant="outline">Coming Soon</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {mockStats.map((s) => (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {s.label}
                </CardTitle>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold">{s.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{s.hint}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sales Force Leaderboard</CardTitle>
            <CardDescription>อันดับ sales ตามยอดขายและ commission</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Award className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">
                ระบบ Sales Force Leaderboard กำลังพัฒนา
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1">Coming Soon</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
