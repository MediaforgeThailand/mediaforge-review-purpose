import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    if (!sessionId) {
      setError("ไม่พบข้อมูลการชำระเงิน");
      setLoading(false);
      return;
    }

    // Poll for the redemption code via public edge function (Main DB)
    let attempts = 0;
    const maxAttempts = 15;
    let cancelled = false;

    const poll = async () => {
      if (cancelled) return;
      attempts++;

      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/get-payment-code`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_KEY,
            },
            body: JSON.stringify({ session_id: sessionId }),
          }
        );

        if (res.ok) {
          const result = await res.json();
          if (result.data?.code) {
            setCode(result.data.code);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Network error — retry
      }

      if (attempts >= maxAttempts) {
        setError("ยังไม่พบ Redemption Code กรุณาติดต่อทีม Sales");
        setLoading(false);
        return;
      }

      setTimeout(poll, 2000);
    };

    poll();
    return () => { cancelled = true; };
  }, [sessionId]);

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    toast.success("คัดลอก Code แล้ว!");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          {loading ? (
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          ) : error ? (
            <div className="text-destructive text-lg font-medium">{error}</div>
          ) : (
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
          )}
          <CardTitle className="text-xl mt-4">
            {loading
              ? "กำลังสร้าง Redemption Code..."
              : error
              ? "เกิดข้อผิดพลาด"
              : "ชำระเงินสำเร็จ!"}
          </CardTitle>
        </CardHeader>
        {!loading && !error && code && (
          <CardContent className="space-y-6 text-center">
            <p className="text-muted-foreground">
              นี่คือ Code สำหรับนำไปใส่ใน MediaForge เพื่อรับ Package ของคุณ
            </p>
            <div className="bg-muted rounded-lg p-6">
              <div className="font-mono text-2xl font-bold tracking-wider text-primary">
                {code}
              </div>
            </div>
            <Button onClick={copyCode} className="w-full" size="lg">
              <Copy className="mr-2 h-4 w-4" /> คัดลอก Code
            </Button>
            <div className="text-sm text-muted-foreground space-y-1">
              <p>📋 นำ Code นี้ไปวางที่หน้า Redeem ใน MediaForge</p>
              <p>⏰ Code มีอายุ 30 วัน</p>
              <p>🔒 ใช้ได้ครั้งเดียวเท่านั้น</p>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
