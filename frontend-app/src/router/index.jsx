import { createBrowserRouter, Navigate } from "react-router-dom";

// ==========================================
// 1. LAYOUTS + KHUNG GỐC (nằm trong file JS chính, tải ngay)
// ==========================================
import RootShell from "../components/layout/RootShell";
import PageLoader from "../components/layout/RootShell/PageLoader";
import MainLayout from "../components/layout/MainLayout";
import AuthLayout from "../components/layout/AuthLayout";
import AdminLayout from "../components/layout/AdminLayout";
import EmployerLayout from "../components/layout/EmployerLayout";
import RouteErrorPage from "../components/layout/RouteErrorPage";
import RequireRole from "../components/layout/RequireRole";

// ==========================================
// 2. TÁCH MÃ THEO TRANG (code splitting)
// Mỗi trang là một file JS riêng, chỉ tải khi người dùng mở trang đó (dùng `lazy` của React Router).
// Lần tải đầu giảm từ ~529 KB xuống ~116 KB gzip: người xem trang chủ không phải tải trình tạo CV,
// trang quản trị... Khi bấm link, trang hiện tại giữ nguyên tới khi mã trang mới về (có thanh tiến
// trình ở RootShell), không bị nháy trắng.
// ==========================================
const page = (load) => ({
  lazy: async () => ({ Component: (await load()).default }),
});

// ==========================================
// CONFIGURATION ROUTER
// ==========================================
export const router = createBrowserRouter([
  {
    // Khung gốc: thanh tiến trình khi đang tải mã trang + <Outlet />
    element: <RootShell />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <PageLoader />,
    children: [
      // --- NHÓM 1: PUBLIC & CANDIDATE (Dùng chung MainLayout) ---
      {
        path: "/",
        element: <MainLayout />,
        errorElement: <RouteErrorPage />,
        children: [
          // Public Routes
          { index: true, ...page(() => import("../pages/public/HomePage")) },
          { path: "jobs", ...page(() => import("../pages/public/JobListPage")) },
          { path: "jobs/:id", ...page(() => import("../pages/public/JobDetailPage")) },
          { path: "companies", ...page(() => import("../pages/public/CompanyListPage")) },
          { path: "companies/:id", ...page(() => import("../pages/public/CompanyDetailPage")) },
          { path: "pricing", ...page(() => import("../pages/public/PricingPage")) },
          { path: "checkout/:id", ...page(() => import("../pages/public/CheckoutPage")) },

          // Candidate Routes (chỉ vai trò CANDIDATE)
          {
            element: <RequireRole role="CANDIDATE" />,
            children: [
              { path: "candidate/dashboard", ...page(() => import("../pages/candidate/DashboardPage")) },
              { path: "candidate/cv-manager", ...page(() => import("../pages/candidate/CVManagerPage")) },
              { path: "candidate/cv-templates", ...page(() => import("../pages/candidate/CVTemplatesPage")) },
              { path: "candidate/cv-builder", ...page(() => import("../pages/candidate/CVBuilderPage")) },
              { path: "candidate/cv-builder/:id", ...page(() => import("../pages/candidate/CVBuilderPage")) },
              { path: "candidate/applications", ...page(() => import("../pages/candidate/MyApplicationsPage")) },
              { path: "candidate/saved-jobs", ...page(() => import("../pages/candidate/SavedJobsPage")) },
              { path: "candidate/profile", ...page(() => import("../pages/candidate/ProfilePage")) },
              { path: "candidate/settings", ...page(() => import("../pages/candidate/SettingsPage")) },
              { path: "candidate/plan", ...page(() => import("../pages/candidate/PlanPage")) },
            ],
          },
        ],
      },

      // --- NHÓM 2: AUTHENTICATION (Dùng AuthLayout) ---
      {
        path: "/auth",
        element: <AuthLayout />,
        children: [
          { path: "login", ...page(() => import("../pages/auth/LoginPage")) },
          { path: "register", ...page(() => import("../pages/auth/RegisterPage")) },
          { path: "forgot-password", ...page(() => import("../pages/auth/ForgotPasswordPage")) },
          { path: "reset-password", ...page(() => import("../pages/auth/ResetPasswordPage")) },
        ],
      },

      // --- NHÓM 3: EMPLOYER (Dùng EmployerLayout) ---
      {
        path: "/employer",
        element: <EmployerLayout />,
        children: [
          { index: true, element: <Navigate to="/employer/dashboard" replace /> },
          { path: "dashboard", ...page(() => import("../pages/employer/DashboardPage")) },
          { path: "profile", ...page(() => import("../pages/employer/CompanyProfilePage")) },
          { path: "jobs", ...page(() => import("../pages/employer/JobManagementPage")) },
          { path: "jobs/create", ...page(() => import("../pages/employer/JobCreatePage")) },
          { path: "jobs/edit/:id", ...page(() => import("../pages/employer/JobEditPage")) },
          { path: "applications", ...page(() => import("../pages/employer/ApplicationListPage")) },
          { path: "applications/:id", ...page(() => import("../pages/employer/ApplicationDetailPage")) },
          { path: "candidates/search", ...page(() => import("../pages/employer/CandidateSearchPage")) },
          { path: "candidates/:userId", ...page(() => import("../pages/employer/CandidateProfileViewPage")) },
          { path: "settings", ...page(() => import("../pages/employer/SettingsPage")) },
          { path: "plan", ...page(() => import("../pages/employer/PlanPage")) },
        ],
      },

      // --- NHÓM 4: ADMIN (Dùng AdminLayout) ---
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          // Tự động chuyển hướng /admin thành /admin/dashboard
          { index: true, element: <Navigate to="/admin/dashboard" replace /> },
          { path: "dashboard", ...page(() => import("../pages/admin/DashboardPage")) },
          { path: "users", ...page(() => import("../pages/admin/UserManagementPage")) },
          { path: "jobs-moderation", ...page(() => import("../pages/admin/JobModerationPage")) },
          { path: "company-moderation", ...page(() => import("../pages/admin/CompanyModerationPage")) },
          { path: "categories", ...page(() => import("../pages/admin/CategoryManagementPage")) },
          { path: "suggestions", ...page(() => import("../pages/admin/SuggestionModerationPage")) },
          { path: "reports", ...page(() => import("../pages/admin/ReportExportPage")) },
        ],
      },

      // --- NHÓM 5: CV PRINT (route trần, không layout/auth — chỉ để headless browser bên backend-core
      // mở và chụp PDF, xem PlaywrightCvPdfExportAdapter; adapter chờ window.__WORKLIFY_SET_CV_DATA__
      // xuất hiện rồi mới bơm dữ liệu, vì mã của trang này giờ tải sau) ---
      { path: "/cv-print", ...page(() => import("../pages/candidate/CvPrintPage")) },
    ],
  },
]);
