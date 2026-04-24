import { Eye, EyeOff, Copy } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { logAudit } from "@/lib/auditLog";

export const CHECKLIST = [
  { key: "id", label: "ID card front + back match the applicant" },
  { key: "selfie", label: "Selfie with ID matches photo on document" },
  { key: "bank", label: "Bank book matches legal name" },
  { key: "social", label: "Social profile is real and active" },
  { key: "duplicate", label: "No duplicate or suspicious account detected" },
] as const;

export function copyToClipboard(value: string, label: string) {
  navigator.clipboard.writeText(value).then(
    () => toast({ title: `${label} copied` }),
    () => toast({ title: "Copy failed", variant: "destructive" }),
  );
}

export function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm mt-1">
        {value || <span className="text-muted-foreground">—</span>}
      </div>
    </div>
  );
}

export function SensitiveField({
  label,
  masked,
  full,
  revealed,
  onToggle,
  auditMeta,
}: {
  label: string;
  masked: string;
  full: string | null;
  revealed: boolean;
  onToggle: () => void;
  /**
   * If provided, an audit log entry will be written when the value is
   * revealed. Pass field-identifying metadata (application_id, field name).
   */
  auditMeta?: {
    field: string;
    application_id: string;
    partner_user_id: string;
    extra?: Record<string, unknown>;
  };
}) {
  const hasFull = !!full && full !== masked;
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm mt-1 flex items-center gap-2">
        <span className="font-mono">{revealed && hasFull ? full : masked}</span>
        <button
          type="button"
          onClick={() => {
            if (!hasFull) {
              toast({
                title: "ข้อมูลเต็มไม่พร้อมใช้งาน",
                description: "Bridge ยังไม่ส่งค่า unmasked มา — ต้องอัปเดตที่ฝั่ง Main",
                variant: "destructive",
              });
              return;
            }
            const willReveal = !revealed;
            onToggle();
            if (willReveal && auditMeta) {
              logAudit("kyc_pii_reveal", {
                field: auditMeta.field,
                application_id: auditMeta.application_id,
                partner_user_id: auditMeta.partner_user_id,
                ...(auditMeta.extra ?? {}),
              });
            }
          }}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title={hasFull ? (revealed ? "Hide" : "Reveal") : "Full value not provided by bridge"}
        >
          {revealed && hasFull ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
        {revealed && hasFull && (
          <button
            type="button"
            onClick={() => copyToClipboard(full!, label)}
            className="text-muted-foreground hover:text-foreground transition-colors"
            title="Copy"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * HEAD-probe a (signed) URL to check if it's still valid. Returns true on
 * 2xx/3xx, false on 4xx/5xx or network errors. Used to detect expired
 * Supabase signed URLs (which return 400 InvalidJWT) before opening a tab.
 */
export async function probeUrl(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}
