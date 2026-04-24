import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PartnerApplicationDetail } from "@/lib/affiliateBridge";
import { ApplicantInfoTab } from "./ApplicantInfoTab";
import { DocumentsTab } from "./DocumentsTab";
import { HistoryTab } from "./HistoryTab";
import { ReviewActions } from "./ReviewActions";

interface Props {
  application: PartnerApplicationDetail;
  onActionComplete: () => void;
  /** Optional: refetch application detail (refreshes signed document URLs). */
  onRefresh?: () => Promise<PartnerApplicationDetail | null>;
}

export function KycDetailDrawer({ application, onActionComplete, onRefresh }: Props) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b space-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">
            {application.legal_first_name} {application.legal_last_name}
          </h2>
          <Badge variant="outline" className="capitalize">
            {application.status.replace("_", " ")}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Submitted{" "}
          {application.submitted_at
            ? format(new Date(application.submitted_at), "PPpp")
            : "—"}
        </p>
      </div>

      <Tabs defaultValue="info" className="flex-1 flex flex-col">
        <TabsList className="mx-6 mt-4 self-start">
          <TabsTrigger value="info">Applicant Info</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <TabsContent value="info" className="mt-0">
            <ApplicantInfoTab application={application} />
          </TabsContent>
          <TabsContent value="documents" className="mt-0">
            <DocumentsTab application={application} onRefresh={onRefresh} />
          </TabsContent>
          <TabsContent value="history" className="mt-0">
            <HistoryTab application={application} />
          </TabsContent>
        </div>
      </Tabs>

      <ReviewActions application={application} onActionComplete={onActionComplete} />
    </div>
  );
}
