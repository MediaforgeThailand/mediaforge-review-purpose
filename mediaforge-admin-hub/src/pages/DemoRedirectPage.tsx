import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";

export default function DemoRedirectPage() {
  const { token } = useParams<{ token: string }>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) {
      setError("Invalid demo link");
      return;
    }

    // Demo links are stored on Main DB, not ERP DB.
    // Redirect directly to Main app — it handles validation & redemption.
    window.location.href = `https://mediaforge.co/demo?token=${token}`;
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold text-foreground">Demo Link</h1>
          <p className="text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
        <p className="text-muted-foreground">กำลังนำคุณไปยัง MediaForge...</p>
      </div>
    </div>
  );
}
