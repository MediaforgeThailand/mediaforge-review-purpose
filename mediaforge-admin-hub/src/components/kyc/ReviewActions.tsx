import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { affiliateBridge, type PartnerApplicationDetail } from "@/lib/affiliateBridge";
import { CHECKLIST } from "./shared";

interface Props {
  application: PartnerApplicationDetail;
  onActionComplete: () => void;
}

type BusyAction = null | "approve" | "reject" | "needs_info";

export function ReviewActions({ application, onActionComplete }: Props) {
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<BusyAction>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [needsInfoOpen, setNeedsInfoOpen] = useState(false);
  const [needsInfoMessage, setNeedsInfoMessage] = useState("");

  const allChecked = CHECKLIST.every((c) => checks[c.key]);

  const onApprove = async () => {
    if (!allChecked) {
      toast({ title: "Complete the checklist first", variant: "destructive" });
      return;
    }
    setBusy("approve");
    try {
      const res = await affiliateBridge.approveApplication(application.id);
      toast({
        title: "Application approved",
        description: `Affiliate code: ${res.affiliate_code}`,
      });
      onActionComplete();
    } catch (e: any) {
      toast({ title: "Approve failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const onReject = async () => {
    if (!rejectReason.trim()) {
      toast({ title: "Reason required", variant: "destructive" });
      return;
    }
    setBusy("reject");
    try {
      await affiliateBridge.rejectApplication(application.id, rejectReason.trim());
      toast({ title: "Application rejected" });
      setRejectOpen(false);
      onActionComplete();
    } catch (e: any) {
      toast({ title: "Reject failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const onNeedsInfo = async () => {
    if (!needsInfoMessage.trim()) {
      toast({ title: "Message required", variant: "destructive" });
      return;
    }
    setBusy("needs_info");
    try {
      await affiliateBridge.requestMoreInfo(application.id, needsInfoMessage.trim());
      toast({ title: "Sent request for more info" });
      setNeedsInfoOpen(false);
      onActionComplete();
    } catch (e: any) {
      toast({ title: "Request failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="border-t p-6 space-y-4 bg-muted/30">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
            Review Checklist
          </div>
          <div className="space-y-2">
            {CHECKLIST.map((c) => (
              <label key={c.key} className="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={!!checks[c.key]}
                  onCheckedChange={(v) =>
                    setChecks((p) => ({ ...p, [c.key]: !!v }))
                  }
                  className="mt-0.5"
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={onApprove}
            disabled={!allChecked || busy !== null}
            className="flex-1 min-w-[120px]"
          >
            {busy === "approve" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Approve
          </Button>
          <Button
            variant="outline"
            onClick={() => setNeedsInfoOpen(true)}
            disabled={busy !== null}
          >
            <MessageSquareWarning className="h-4 w-4" /> Needs Info
          </Button>
          <Button
            variant="outline"
            onClick={() => setRejectOpen(true)}
            disabled={busy !== null}
            className="text-destructive hover:text-destructive"
          >
            <XCircle className="h-4 w-4" /> Reject
          </Button>
        </div>
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject application</DialogTitle>
            <DialogDescription>The applicant will see this reason.</DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason for rejection…"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={onReject}
              disabled={busy === "reject"}
            >
              {busy === "reject" && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={needsInfoOpen} onOpenChange={setNeedsInfoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request more info</DialogTitle>
            <DialogDescription>
              Tell the applicant what's missing or unclear.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Describe what's needed…"
            value={needsInfoMessage}
            onChange={(e) => setNeedsInfoMessage(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNeedsInfoOpen(false)}>
              Cancel
            </Button>
            <Button onClick={onNeedsInfo} disabled={busy === "needs_info"}>
              {busy === "needs_info" && <Loader2 className="h-4 w-4 animate-spin" />}
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
