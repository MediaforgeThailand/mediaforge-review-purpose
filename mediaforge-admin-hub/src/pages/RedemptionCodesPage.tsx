import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Copy, Search, TicketCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { adminApi } from "@/lib/adminApi";

interface RedemptionCode {
  id: string;
  code: string;
  plan_name: string;
  billing_cycle: string;
  customer_email: string | null;
  credits: number;
  price_thb: number;
  status: string;
  redeemed_at: string | null;
  created_at: string;
  expires_at: string;
}

const cycleLabel = (c: string) => {
  const map: Record<string, string> = {
    "1_month": "1 เดือน", "3_months": "3 เดือน", "6_months": "6 เดือน",
    "12_months": "12 เดือน", "12_month_annual": "12 เดือน",
  };
  return map[c] || c;
};

export default function RedemptionCodesPage() {
  const [codes, setCodes] = useState<RedemptionCode[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchCodes = async () => {
    setLoading(true);
    try {
      const result = await adminApi<{ data: RedemptionCode[] }>("list_codes");
      setCodes(result.data ?? []);
    } catch (err) {
      console.error("Failed to fetch codes:", err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchCodes(); }, []);

  const filtered = codes.filter(
    (c) =>
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      (c.customer_email ?? "").toLowerCase().includes(search.toLowerCase()) ||
      c.plan_name.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: codes.length,
    active: codes.filter((c) => c.status === "pending" && new Date(c.expires_at) > new Date()).length,
    redeemed: codes.filter((c) => c.status === "redeemed").length,
    expired: codes.filter((c) => c.status === "expired" || (c.status === "pending" && new Date(c.expires_at) <= new Date())).length,
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success("คัดลอก Code แล้ว!");
  };

  const getStatus = (c: RedemptionCode) => {
    if (c.status === "redeemed") return { label: "ใช้แล้ว", variant: "secondary" as const };
    if (c.status === "expired" || new Date(c.expires_at) <= new Date()) return { label: "หมดอายุ", variant: "destructive" as const };
    return { label: "พร้อมใช้", variant: "default" as const };
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <TicketCheck className="h-6 w-6" /> Redemption Codes
          </h1>
          <p className="text-muted-foreground">
            ติดตาม Code ที่สร้างจากการชำระเงินผ่าน Direct Sales (Main DB)
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-4 pb-4"><div className="text-2xl font-bold">{stats.total}</div><div className="text-xs text-muted-foreground">ทั้งหมด</div></CardContent></Card>
          <Card><CardContent className="pt-4 pb-4"><div className="text-2xl font-bold text-primary">{stats.active}</div><div className="text-xs text-muted-foreground">พร้อมใช้</div></CardContent></Card>
          <Card><CardContent className="pt-4 pb-4"><div className="text-2xl font-bold text-muted-foreground">{stats.redeemed}</div><div className="text-xs text-muted-foreground">ใช้แล้ว</div></CardContent></Card>
          <Card><CardContent className="pt-4 pb-4"><div className="text-2xl font-bold text-destructive">{stats.expired}</div><div className="text-xs text-muted-foreground">หมดอายุ</div></CardContent></Card>
        </div>

        <Card>
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">รายการ Codes</h3>
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="ค้นหา code, อีเมล, แพ็ค..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>แพ็คเกจ</TableHead>
                  <TableHead>อีเมลลูกค้า</TableHead>
                  <TableHead className="text-right">เครดิต</TableHead>
                  <TableHead className="text-right">ราคา</TableHead>
                  <TableHead>สถานะ</TableHead>
                  <TableHead>สร้างเมื่อ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">กำลังโหลด...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{search ? "ไม่พบผลลัพธ์" : "ยังไม่มี Redemption Code"}</TableCell></TableRow>
                ) : (
                  filtered.map((c) => {
                    const status = getStatus(c);
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <code className="font-mono text-sm font-medium">{c.code}</code>
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copyCode(c.code)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{c.plan_name}</div>
                          <div className="text-xs text-muted-foreground">{cycleLabel(c.billing_cycle)}</div>
                        </TableCell>
                        <TableCell className="text-sm">{c.customer_email ?? "—"}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{c.credits.toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm">฿{Number(c.price_thb).toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell>
                          <Badge variant={status.variant}>{status.label}</Badge>
                          {c.status === "redeemed" && c.redeemed_at && (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {new Date(c.redeemed_at).toLocaleDateString("th-TH")}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(c.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
