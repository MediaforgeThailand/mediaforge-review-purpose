import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import type { PartnerApplicationDetail } from "@/lib/affiliateBridge";
import { Field, SensitiveField } from "./shared";

interface Props {
  application: PartnerApplicationDetail;
}

export function ApplicantInfoTab({ application }: Props) {
  const [notes, setNotes] = useState("");
  const [revealId, setRevealId] = useState(false);
  const [revealBank, setRevealBank] = useState(false);

  const applicantName =
    `${application.legal_first_name} ${application.legal_last_name}`.trim();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Full Name" value={applicantName} />
        <Field label="Phone" value={application.phone_e164} />
        <SensitiveField
          label="National ID"
          masked={application.national_id_masked}
          full={application.national_id}
          revealed={revealId}
          onToggle={() => setRevealId((v) => !v)}
          auditMeta={{
            field: "national_id",
            application_id: application.id,
            partner_user_id: application.user_id,
            extra: { applicant_name: applicantName },
          }}
        />
        <Field label="Country" value={application.country_code} />
        <Field
          label="Address"
          value={[
            application.address_line1,
            application.address_line2,
            application.city,
            application.postal_code,
          ]
            .filter(Boolean)
            .join(", ")}
        />
        <Field label="Bank" value={application.bank_name} />
        <Field label="Account Name" value={application.bank_account_name} />
        <SensitiveField
          label="Account No."
          masked={application.bank_account_masked}
          full={application.bank_account_no}
          revealed={revealBank}
          onToggle={() => setRevealBank((v) => !v)}
          auditMeta={{
            field: "bank_account_no",
            application_id: application.id,
            partner_user_id: application.user_id,
            extra: {
              bank_name: application.bank_name,
              applicant_name: applicantName,
            },
          }}
        />
        <Field
          label="Social"
          value={
            application.social_profile_url ? (
              <a
                href={application.social_profile_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                {application.social_platform} <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              application.social_platform
            )
          }
        />
        <Field label="Followers" value={application.follower_count?.toLocaleString()} />
      </div>

      <div className="pt-4 border-t">
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
          Reviewer Notes
        </div>
        <Textarea
          placeholder="Internal notes for this application…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>
    </div>
  );
}
