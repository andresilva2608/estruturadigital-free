import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import { AdminLayout } from "./components/layout/AdminLayout";
import { StudentLayout } from "./components/layout/StudentLayout";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminLogin from "./pages/admin/Login";
import ProjectsPage from "./pages/admin/Projects";
import ProductsPage from "./pages/admin/Products";
import CustomersPage from "./pages/admin/Customers";
import ProjectConfig from "./pages/admin/ProjectConfig";
import ProductConfig from "./pages/admin/ProductConfig";
import CheckoutBuilder from "./pages/admin/CheckoutBuilder";
import Tracking from "./pages/admin/Tracking";
import Offers from "./pages/admin/Offers";
import CommentsPage from "./pages/admin/Comments";
import IntegrationsPage from "./pages/admin/Integrations";
import StudentLogin from "./pages/student/Login";
import StudentHome from "./pages/student/Home";
import StudentProduct from "./pages/student/Product";
import StudentLesson from "./pages/student/Lesson";
import StudentFavorites from "./pages/student/Favorites";
import StudentProfile from "./pages/student/Profile";
import StudentProducts from "./pages/student/Products";
import StudentProgress from "./pages/student/Progress";
import StudentCertificates from "./pages/student/Certificates";
import StudentSupport from "./pages/student/Support";
import AdminTickets from "./pages/admin/Tickets";
import EstruturaDigitalAdsDashboard from "./pages/admin/skyads/Dashboard";
import AdsCampaigns from "./pages/admin/skyads/Campaigns";
import EstruturaDigitalAdsAccounts from "./pages/admin/skyads/Accounts";
import ProjectSlug from "./pages/public/ProjectSlug";
import ProjectLegalPage from "./pages/public/ProjectLegalPage";
import Checkout from "./pages/public/Checkout";
import CheckoutSuccess from "./pages/public/CheckoutSuccess";
import CheckoutPending from "./pages/public/CheckoutPending";
import CheckoutFailure from "./pages/public/CheckoutFailure";
import AuthCallback from "./pages/public/AuthCallback";
import PrivacyPolicy from "./pages/public/PrivacyPolicy";
import TermsOfUse from "./pages/public/TermsOfUse";
import { ErrorBoundary } from "./components/ErrorBoundary";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx/5xx errors
        const status = error?.response?.status;
        if (status && status >= 400) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
      // Evita refetch em remontagens rápidas de rota (cada fetch custa
      // leituras no Firestore). Hooks que precisam de dado sempre fresco
      // declaram staleTime: 0 explicitamente.
      staleTime: 30_000,
    },
  },
});

console.log("VERSION: 2.5 - SKYADS UPDATE"); // Debug deployment

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />

              
              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:id/config" element={<ProjectConfig />} />
                <Route path="projects/:id/tracking" element={<Tracking />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="products/:id/config" element={<ProductConfig />} />
                <Route path="products/:id/checkout" element={<CheckoutBuilder />} />
                <Route path="products/:id/offers" element={<Offers />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="comments" element={<CommentsPage />} />
                <Route path="tickets" element={<AdminTickets />} />
                <Route path="integrations" element={<IntegrationsPage />} />
                <Route path="skyads" element={<EstruturaDigitalAdsDashboard />} />
                <Route path="skyads/campaigns" element={<AdsCampaigns />} />
                <Route path="skyads/accounts" element={<EstruturaDigitalAdsAccounts />} />
              </Route>

              {/* Student Routes */}
              <Route path="/student/login" element={<StudentLogin />} />
              <Route
                path="/student"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentHome />} />
                <Route path="product/:id" element={<StudentProduct />} />
                <Route path="lesson/:id" element={<StudentLesson />} />
                <Route path="favorites" element={<StudentFavorites />} />
                <Route path="profile" element={<StudentProfile />} />
                <Route path="products" element={<StudentProducts />} />
                <Route path="progress" element={<StudentProgress />} />
                <Route path="certificates" element={<StudentCertificates />} />
                <Route path="support" element={<StudentSupport />} />

              </Route>
              
              {/* Public Project Slug Route */}
              <Route path="/p/:slug" element={<ProjectSlug />} />
              <Route path="/p/:slug/:page" element={<ProjectLegalPage />} />

              {/* Public Checkout Routes */}
              <Route path="/checkout/:offerId" element={<Checkout />} />
              <Route path="/checkout/success" element={<CheckoutSuccess />} />
              <Route path="/checkout/pending" element={<CheckoutPending />} />
              <Route path="/checkout/failure" element={<CheckoutFailure />} />

              {/* Auth Callback (Magic Link) */}
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/m/:code" element={<AuthCallback />} />

              {/* Legal Pages */}
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms-of-use" element={<TermsOfUse />} />

              {/* Developer Docs */}

              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
