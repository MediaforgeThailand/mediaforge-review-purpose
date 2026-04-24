import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

interface Props {
  title: string;
  description?: string;
}

export default function PlaceholderPage({ title, description }: Props) {
  return (
    <AdminLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        <Card className="p-12 flex flex-col items-center justify-center text-center text-muted-foreground gap-2">
          <Construction className="h-8 w-8" />
          <p className="font-medium text-foreground">Coming soon</p>
          <p className="text-sm">This page is reserved and will be implemented next.</p>
        </Card>
      </div>
    </AdminLayout>
  );
}
