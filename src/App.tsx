import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { RoleRoute } from "@/routes/RoleRoute";
import HomeRoute from "@/routes/HomeRoute";
import LoginPage from "./pages/LoginPage";
import BusinessesPage from "./pages/BusinessesPage";
import BusinessDetailsPage from "./pages/BusinessDetailsPage";
import SalesDashboardPage from "./pages/SalesDashboardPage";
import SalesClientsPage from "./pages/SalesClientsPage";
import SalesClientPage from "./pages/SalesClientPage";
import OnboardingListPage from "./pages/OnboardingListPage";
import OnboardingWorkspacePage from "./pages/OnboardingWorkspacePage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AiEmailsPage from "./pages/AiEmailsPage";
import AiEmailLeadsPage from "./pages/AiEmailLeadsPage";
import AiEmailLeadDetailPage from "./pages/AiEmailLeadDetailPage";
import SalesAssistantDashboardPage from "./pages/SalesAssistantDashboardPage";
import SalesAssistantLeadsPage from "./pages/SalesAssistantLeadsPage";
import SalesAssistantLeadDetailPage from "./pages/SalesAssistantLeadDetailPage";
import SalesAssistantCampaignsPage from "./pages/SalesAssistantCampaignsPage";
import SalesAssistantCampaignDetailPage from "./pages/SalesAssistantCampaignDetailPage";
import SalesAssistantCallsPage from "./pages/SalesAssistantCallsPage";
import SalesAssistantCallDetailPage from "./pages/SalesAssistantCallDetailPage";
import SalesAssistantAppointmentsPage from "./pages/SalesAssistantAppointmentsPage";
import SalesAssistantCompliancePage from "./pages/SalesAssistantCompliancePage";
import SalesAssistantKnowledgePage from "./pages/SalesAssistantKnowledgePage";
import MiaOverviewPage from "./pages/MiaOverviewPage";
import MiaResearchPage from "./pages/MiaResearchPage";
import MiaInboxPage from "./pages/MiaInboxPage";
import MiaThreadPage from "./pages/MiaThreadPage";
import MiaDraftsPage from "./pages/MiaDraftsPage";
import MiaConsultationsPage from "./pages/MiaConsultationsPage";
import MiaEmailCampaignsPage from "./pages/MiaEmailCampaignsPage";
import MiaEmailCampaignDetailPage from "./pages/MiaEmailCampaignDetailPage";
import MiaControlsPage from "./pages/MiaControlsPage";
import MiaOperationsPage from "./pages/MiaOperationsPage";
import UsagePage from "./pages/UsagePage";
import AuditPage from "./pages/AuditPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<HomeRoute />} />
            <Route path="/sales" element={<SalesDashboardPage />} />
            <Route path="/sales/clients" element={<SalesClientsPage />} />
            <Route path="/sales/clients/:id" element={<SalesClientPage />} />
            <Route path="/businesses" element={<RoleRoute roles={["SUPER_ADMIN"]}><BusinessesPage /></RoleRoute>} />
            <Route path="/businesses/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><BusinessDetailsPage /></RoleRoute>} />
            <Route path="/onboarding" element={<OnboardingListPage />} />
            <Route path="/onboarding/:id" element={<OnboardingWorkspacePage />} />
            <Route path="/admin-users" element={<RoleRoute roles={["SUPER_ADMIN"]}><AdminUsersPage /></RoleRoute>} />
            <Route path="/ai-emails" element={<RoleRoute roles={["SUPER_ADMIN"]}><AiEmailsPage /></RoleRoute>} />
            <Route path="/ai-emails/leads" element={<RoleRoute roles={["SUPER_ADMIN"]}><AiEmailLeadsPage /></RoleRoute>} />
            <Route path="/ai-emails/leads/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><AiEmailLeadDetailPage /></RoleRoute>} />
            <Route path="/sales-assistant" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantDashboardPage /></RoleRoute>} />
            <Route path="/sales-assistant/leads" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantLeadsPage /></RoleRoute>} />
            <Route path="/sales-assistant/leads/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantLeadDetailPage /></RoleRoute>} />
            <Route path="/sales-assistant/campaigns" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantCampaignsPage /></RoleRoute>} />
            <Route path="/sales-assistant/campaigns/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantCampaignDetailPage /></RoleRoute>} />
            <Route path="/sales-assistant/calls" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantCallsPage /></RoleRoute>} />
            <Route path="/sales-assistant/calls/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantCallDetailPage /></RoleRoute>} />
            <Route path="/sales-assistant/appointments" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantAppointmentsPage /></RoleRoute>} />
            <Route path="/sales-assistant/compliance" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantCompliancePage /></RoleRoute>} />
            <Route path="/sales-assistant/knowledge" element={<RoleRoute roles={["SUPER_ADMIN"]}><SalesAssistantKnowledgePage /></RoleRoute>} />
            <Route path="/sales-assistant/mia" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaOverviewPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/research" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaResearchPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/inbox" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaInboxPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/inbox/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaThreadPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/drafts" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaDraftsPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/consultations" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaConsultationsPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/email-campaigns" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaEmailCampaignsPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/email-campaigns/:id" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaEmailCampaignDetailPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/controls" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaControlsPage /></RoleRoute>} />
            <Route path="/sales-assistant/mia/operations" element={<RoleRoute roles={["SUPER_ADMIN"]}><MiaOperationsPage /></RoleRoute>} />
            <Route path="/usage" element={<RoleRoute roles={["SUPER_ADMIN"]}><UsagePage /></RoleRoute>} />
            <Route path="/audit" element={<RoleRoute roles={["SUPER_ADMIN"]}><AuditPage /></RoleRoute>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
