import { format } from "date-fns";
import type { PartnerApplicationDetail } from "@/lib/affiliateBridge";

interface Props {
  application: PartnerApplicationDetail;
}

export function HistoryTab({ application }: Props) {
  return (
    <div className="space-y-2 text-sm">
      <div className="rounded-md border p-3">
        <div className="font-medium">Created</div>
        <div className="text-xs text-muted-foreground">
          {format(new Date(application.created_at), "PPpp")}
        </div>
      </div>
      {application.submitted_at && (
        <div className="rounded-md border p-3">
          <div className="font-medium">Submitted</div>
          <div className="text-xs text-muted-foreground">
            {format(new Date(application.submitted_at), "PPpp")}
          </div>
        </div>
      )}
      {application.rejection_reason && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3">
          <div className="font-medium text-destructive">Rejection reason</div>
          <div className="text-xs text-destructive/80">
            {application.rejection_reason}
          </div>
        </div>
      )}
      {application.needs_info_message && (
        <div className="rounded-md border border-warning/30 bg-warning/10 p-3">
          <div className="font-medium text-warning">Needs info message</div>
          <div className="text-xs text-warning/80">
            {application.needs_info_message}
          </div>
        </div>
      )}
    </div>
  );
}
