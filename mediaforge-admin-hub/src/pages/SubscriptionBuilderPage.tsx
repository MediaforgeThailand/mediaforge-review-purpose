import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { adminFetch } from "@/lib/adminApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { QRCodeSVG } from "qrcode.react";
import { Copy, ExternalLink, Loader2, Percent } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/adminApi";

interface Plan {
  id: string;
  name: string;
  billing_cycle: string;
  price_thb: number;
  stripe_price_id: string | null;
  upfront_credits: number;
  sort_order: number;
}

const BILLING_OPTIONS = [
  { value: "3_months", label: "3 เดือน", months: 3, discount: 15 },
  { value: "6_months", label: "6 เดือน", months: 6, discount: 20 },
  { value: "12_months", label: "12 เดือน", months: 12, discount: 25 },
];

export default function SubscriptionBuilderPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [customerEmail, setCustomerEmail] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState("3_months");
  const [extraDiscount, setExtraDiscount] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    adminApi<{ data: Plan[] }>("list_plans").then((result) => {
      setPlans(result.data ?? []);
    }).catch(console.error);
  }, []);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const billingOption = BILLING_OPTIONS.find((b) => b.value === billingCycle);
  const months = billingOption?.months ?? 3;
  const creditsPerMonth = selectedPlan?.upfront_credits ?? 0;
  const totalCredits = creditsPerMonth * months;

  const baseMonthlyPrice = selectedPlan?.price_thb ?? 0;
  const baseTotal = baseMonthlyPrice * months;
  const directSalesDiscount = billingOption?.discount ?? 0;
  const directSalesPrice = baseTotal * (1 - directSalesDiscount / 100);
  const extraDiscountPercent = parseFloat(extraDiscount) || 0;
  const combinedDiscount = directSalesDiscount + extraDiscountPercent;
  const finalPrice = Math.max(0, baseTotal * (1 - combinedDiscount / 100));
  const totalDiscount = baseTotal > 0 ? Math.round((1 - finalPrice / baseTotal) * 100) : 0;

  const handleGenerate = async () => {
    if (!customerEmail || !selectedPlan) {
      toast.error("กรุณากรอกอีเมลลูกค้าและเลือกแพ็คเกจ");
      return;
    }
    setLoading(true);
    try {
      const data = await adminFetch<{ url?: string; error?: string }>(
        "generate-stripe-link",
        {
          customer_email: customerEmail,
          plan_id: selectedPlan.id,
          discount_percent: combinedDiscount,
          billing_cycle: billingCycle,
        }
      );
      if (data?.url) {
        setGeneratedUrl(data.url);
        toast.success("สร้าง Stripe link สำเร็จ!");
      } else {
        throw new Error(data?.error || "ไม่สามารถสร้าง link ได้");
      }
    } catch (err: any) {
      toast.error(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  const copyUrl = () => {
    navigator.clipboard.writeText(generatedUrl);
    toast.success("คัดลอก Link แล้ว!");
  };

  const ALLOWED_PLANS = ["Starter", "Growth", "Professional", "Enterprise"];
  const uniquePlans = plans
    .filter((p) => ALLOWED_PLANS.includes(p.name))
    .reduce((acc, p) => {
      if (!acc.find((x) => x.name === p.name)) acc.push(p);
      return acc;
    }, [] as Plan[]);

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-semibold">Subscription Builder</h1>
          <p className="text-muted-foreground">สร้าง Payment Link สำหรับ Direct Sales — ราคาพิเศษเฉพาะลูกค้าที่ซื้อผ่านทีมขาย</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">สร้าง Payment Link</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>อีเมลลูกค้า</Label>
              <Input
                type="email"
                placeholder="customer@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>เลือกแพ็คเกจ</Label>
              <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                <SelectTrigger><SelectValue placeholder="เลือกแพ็คเกจ" /></SelectTrigger>
                <SelectContent>
                  {uniquePlans.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>ระยะเวลา</Label>
              <div className="grid grid-cols-3 gap-2">
                {BILLING_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBillingCycle(opt.value)}
                    className={`relative rounded-lg border p-3 text-center transition-all ${
                      billingCycle === opt.value
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="font-medium text-sm">{opt.label}</div>
                    <Badge variant="secondary" className="mt-1 text-xs bg-success/10 text-success border-0">
                      ลด {opt.discount}%
                    </Badge>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Percent className="h-3 w-3" /> ส่วนลดเพิ่มเติม (ถ้ามี)
              </Label>
              <Input
                type="number"
                min="0"
                max="50"
                placeholder="0"
                value={extraDiscount}
                onChange={(e) => setExtraDiscount(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">ส่วนลดพิเศษเพิ่มจากราคา Direct Sales (เช่น สำหรับลูกค้า VIP)</p>
            </div>

            {selectedPlan && (
              <div className="rounded-lg bg-muted p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">แพ็คเกจ</span>
                  <span className="font-medium">{selectedPlan.name} — {billingOption?.label}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Credits/เดือน</span>
                  <span className="text-sm">{creditsPerMonth.toLocaleString()} credits</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Credits รวมทั้งหมด ({months} เดือน)</span>
                  <span className="font-semibold text-primary">{totalCredits.toLocaleString()} credits</span>
                </div>
                <div className="border-t border-border my-1" />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">ราคาปกติ</span>
                  <span className="text-sm line-through text-muted-foreground">
                    ฿{baseTotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">ราคา Direct Sales (ลด {directSalesDiscount}%)</span>
                  <span className="text-sm">
                    ฿{directSalesPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                {extraDiscountPercent > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">ส่วนลดเพิ่มเติม ({extraDiscount}%)</span>
                    <span className="text-sm text-success">
                      -฿{(directSalesPrice - finalPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
                <div className="border-t border-border pt-3 flex items-center justify-between">
                  <span className="font-medium">ราคาสุทธิ</span>
                  <div className="text-right">
                    <span className="text-2xl font-bold">
                      ฿{finalPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    <div className="text-xs text-success">
                      ประหยัด {totalDiscount}% จากราคาปกติ
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  เฉลี่ย ฿{(finalPrice / months).toLocaleString(undefined, { minimumFractionDigits: 2 })}/เดือน
                </div>
              </div>
            )}

            <Button onClick={handleGenerate} disabled={loading || !selectedPlan} className="w-full">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              สร้าง Stripe Payment Link
            </Button>
          </CardContent>
        </Card>

        {generatedUrl && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Payment Link ที่สร้างแล้ว</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Input value={generatedUrl} readOnly className="font-mono text-sm" />
                <Button size="icon" variant="outline" onClick={copyUrl}>
                  <Copy className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" asChild>
                  <a href={generatedUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
              <div className="flex justify-center p-4 bg-card border rounded-lg">
                <QRCodeSVG value={generatedUrl} size={180} />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}
