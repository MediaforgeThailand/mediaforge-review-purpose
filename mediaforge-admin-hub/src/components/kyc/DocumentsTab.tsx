import { useState } from "react";
import { ExternalLink, FileText, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import type { PartnerApplicationDetail } from "@/lib/affiliateBridge";
import { probeUrl } from "./shared";

interface Props {
  application: PartnerApplicationDetail;
  onRefresh?: () => Promise<PartnerApplicationDetail | null>;
}

type DocKey = keyof PartnerApplicationDetail["signed_urls"];

const DOC_DEFS: { key: DocKey; label: string }[] = [
  { key: "id_card_front", label: "ID Card (Front)" },
  { key: "id_card_back", label: "ID Card (Back)" },
  { key: "bank_book", label: "Bank Book" },
  { key: "selfie_with_id", label: "Selfie with ID" },
];

export function DocumentsTab({ application, onRefresh }: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const [openingKey, setOpeningKey] = useState<string | null>(null);

  const handleRefreshDocs = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      const next = await onRefresh();
      if (next) toast({ title: "ลิงก์เอกสารถูกรีเฟรชแล้ว" });
    } finally {
      setRefreshing(false);
    }
  };

  /**
   * Probe a signed URL with HEAD before opening — Supabase signed URLs return
   * 400 InvalidJWT when expired. If expired, refresh and retry once. On
   * success open the URL in a new tab; on failure show a friendly toast.
   */
  const openDocument = async (key: DocKey, url: string, label: string) => {
    setOpeningKey(key);
    try {
      let target = url;
      let ok = await probeUrl(target);

      if (!ok && onRefresh) {
        const next = await onRefresh();
        const fresh = next?.signed_urls?.[key];
        if (fresh) {
          target = fresh;
          ok = await probeUrl(target);
        }
      }

      if (!ok) {
        toast({
          title: "ลิงก์เอกสารหมดอายุ",
          description: `ไม่สามารถเปิด ${label} ได้ — กรุณาปิดและเปิด drawer ใหม่`,
          variant: "destructive",
        });
        return;
      }

      window.open(target, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningKey(null);
    }
  };

  const docs = DOC_DEFS.map((d) => ({
    ...d,
    url: application.signed_urls[d.key],
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          ลิงก์เอกสารหมดอายุใน ~1 ชม. — กด Refresh ถ้ากดแล้วเปิดไม่ได้
        </p>
        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshDocs}
            disabled={refreshing}
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh links
          </Button>
        )}
      </div>
      {docs.map((d) => {
        const opening = openingKey === d.key;
        return (
          <div
            key={d.key}
            className="flex items-center justify-between rounded-md border p-3"
          >
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{d.label}</span>
            </div>
            {d.url ? (
              <Button
                variant="outline"
                size="sm"
                disabled={opening || refreshing}
                onClick={() => openDocument(d.key, d.url!, d.label)}
              >
                {opening ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    View <ExternalLink className="ml-1 h-3 w-3" />
                  </>
                )}
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Not uploaded</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
