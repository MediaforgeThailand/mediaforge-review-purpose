import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import UserManagementPage from "./pages/UserManagementPage";
import SubscriptionBuilderPage from "./pages/SubscriptionBuilderPage";
import RedemptionCodesPage from "./pages/RedemptionCodesPage";
import DemoLinksPage from "./pages/DemoLinksPage";
import AuditLogsPage from "./pages/AuditLogsPage";
import PricingManagerPage from "./pages/PricingManagerPage";
import UserDeepDivePage from "./pages/UserDeepDivePage";
import PaymentSuccessPage from "./pages/PaymentSuccessPage";
import ReviewQueuePage from "./pages/ReviewQueuePage";
import FlowReviewPage from "./pages/FlowReviewPage";
import DemoRedirectPage from "./pages/DemoRedirectPage";
import KycReviewPage from "./pages/KycReviewPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import PartnersListPage from "./pages/PartnersListPage";
import PartnerDetailPage from "./pages/PartnerDetailPage";
import PayoutsListPage from "./pages/PayoutsListPage";
import PayoutDetailPage from "./pages/PayoutDetailPage";
import FraudAlertsPage from "./pages/FraudAlertsPage";
import PlatformControlsPage from "./pages/PlatformControlsPage";
import CommissionLogPage from "./pages/CommissionLogPage";
import SalesStatsPage from "./pages/SalesStatsPage";
import AffiliateDebugPage from "./pages/AffiliateDebugPage";
import ActiveFlowsPage from "./pages/ActiveFlowsPage";
import RetryQueuePage from "./pages/RetryQueuePage";
import NotFound from "./pages/NotFound";
import { Loader2 } from "lucide-react";
import { useLocation } from "react-router-dom";
import { canAccessRoute, defaultLandingForRole } from "@/lib/permissions";

const queryClient = new QueryClient();

const ALLOWED_ROLES = new Set(["admin", "sales", "creator"]);

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, userRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!userRole || !ALLOWED_ROLES.has(userRole)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold">Access Denied</h1>
          <p className="text-muted-foreground">You don't have permission to access this portal.</p>
        </div>
      </div>
    );
  }

  if (!canAccessRoute(userRole, location.pathname)) {
    return <Navigate to={defaultLandingForRole(userRole)} replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading, userRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const landing = user ? defaultLandingForRole(userRole) : "/login";

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={landing} replace /> : <LoginPage />} />
      <Route path="/" element={<Navigate to={landing} replace />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute><UserManagementPage /></ProtectedRoute>} />
      <Route path="/subscriptions" element={<ProtectedRoute><SubscriptionBuilderPage /></ProtectedRoute>} />
      <Route path="/pricing" element={<ProtectedRoute><PricingManagerPage /></ProtectedRoute>} />
      <Route path="/user-deep-dive" element={<ProtectedRoute><UserDeepDivePage /></ProtectedRoute>} />
      <Route path="/redemption-codes" element={<ProtectedRoute><RedemptionCodesPage /></ProtectedRoute>} />
      <Route path="/demo-links" element={<ProtectedRoute><DemoLinksPage /></ProtectedRoute>} />
      <Route path="/review-queue" element={<ProtectedRoute><ReviewQueuePage /></ProtectedRoute>} />
      <Route path="/review-queue/:flowId" element={<ProtectedRoute><FlowReviewPage /></ProtectedRoute>} />
      <Route path="/audit-logs" element={<ProtectedRoute><AuditLogsPage /></ProtectedRoute>} />
      <Route path="/audit" element={<ProtectedRoute><AuditLogsPage /></ProtectedRoute>} />
      <Route path="/kyc" element={<ProtectedRoute><KycReviewPage /></ProtectedRoute>} />
      <Route path="/partners" element={<ProtectedRoute><PartnersListPage /></ProtectedRoute>} />
      <Route path="/partners/:id" element={<ProtectedRoute><PartnerDetailPage /></ProtectedRoute>} />
      <Route path="/affiliate-analytics" element={<ProtectedRoute><PlaceholderPage title="Affiliate Analytics" description="Conversion, revenue, and partner performance." /></ProtectedRoute>} />
      <Route path="/fraud" element={<ProtectedRoute><FraudAlertsPage /></ProtectedRoute>} />
      <Route path="/fraud-alerts" element={<ProtectedRoute><FraudAlertsPage /></ProtectedRoute>} />
      <Route path="/payouts" element={<ProtectedRoute><PayoutsListPage /></ProtectedRoute>} />
      <Route path="/payouts/:id" element={<ProtectedRoute><PayoutDetailPage /></ProtectedRoute>} />
      <Route path="/commissions" element={<ProtectedRoute><CommissionLogPage /></ProtectedRoute>} />
      <Route path="/sales-stats" element={<ProtectedRoute><SalesStatsPage /></ProtectedRoute>} />
      <Route path="/platform-controls" element={<ProtectedRoute><PlatformControlsPage /></ProtectedRoute>} />
      <Route path="/admin/affiliate/debug" element={<ProtectedRoute><AffiliateDebugPage /></ProtectedRoute>} />
      <Route path="/active-flows" element={<ProtectedRoute><ActiveFlowsPage /></ProtectedRoute>} />
      <Route path="/retry-queue" element={<ProtectedRoute><RetryQueuePage /></ProtectedRoute>} />
      <Route path="/payment-success" element={<PaymentSuccessPage />} />
      <Route path="/demo/:token" element={<DemoRedirectPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
