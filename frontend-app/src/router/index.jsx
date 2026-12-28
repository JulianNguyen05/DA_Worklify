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
import { tx } from "@/i18n";

// ==========================================
// 2. TÁCH MÃ THEO TRANG (code splitting)
// Mỗi trang là một file JS riêng, chỉ tải khi người dùng mở trang đó (dùng `lazy` của React Router).
// Lần tải đầu giảm từ ~529 KB xuống ~116 KB gzip: người xem trang chủ không phải tải trình tạo CV,
// trang quản trị... Khi bấm link, trang hiện tại giữ nguyên tới khi mã trang mới về (có thanh tiến
// trình ở RootShell), không bị nháy trắng.
// ==========================================
// title: tiêu đề tab trình duyệt (RootShell đặt document.title = "<title> | Worklify")
const page = (load, title) => ({
  lazy: async () => ({ Component: (await load()).default }),
  ...(title ? { handle: { title } } : {}),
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
          { path: "jobs", ...page(() => import("../pages/public/JobListPage"), tx("Việc làm")) },
          { path: "jobs/:id", ...page(() => import("../pages/public/JobDetailPage"), tx("Chi tiết việc làm")) },
          { path: "companies", ...page(() => import("../pages/public/CompanyListPage"), tx("Doanh nghiệp")) },
          { path: "companies/:id", ...page(() => import("../pages/public/CompanyDetailPage"), tx("Thông tin doanh nghiệp")) },
          { path: "pricing", ...page(() => import("../pages/public/PricingPage"), tx("Bảng giá")) },
          { path: "checkout/:id", ...page(() => import("../pages/public/CheckoutPage"), tx("Thanh toán")) },

          // Candidate Routes (chỉ vai trò CANDIDATE)
          {
            element: <RequireRole role="CANDIDATE" />,
            children: [
              { path: "candidate/dashboard", ...page(() => import("../pages/candidate/DashboardPage"), tx("Tổng quan")) },
              { path: "candidate/cv-manager", ...page(() => import("../pages/candidate/CVManagerPage"), tx("Quản lý CV")) },
              { path: "candidate/cv-templates", ...page(() => import("../pages/candidate/CVTemplatesPage"), tx("Mẫu CV")) },
              { path: "candidate/cv-builder", ...page(() => import("../pages/candidate/CVBuilderPage"), tx("Trình tạo CV")) },
              { path: "candidate/cv-builder/:id", ...page(() => import("../pages/candidate/CVBuilderPage"), tx("Trình tạo CV")) },
              { path: "candidate/applications", ...page(() => import("../pages/candidate/MyApplicationsPage"), tx("Việc đã ứng tuyển")) },
              { path: "candidate/calendar", ...page(() => import("../pages/candidate/CalendarPage"), tx("Lịch")) },
              { path: "candidate/skill-map", ...page(() => import("../pages/candidate/SkillMapPage"), tx("Bản đồ kỹ năng")) },
              { path: "candidate/saved-jobs", ...page(() => import("../pages/candidate/SavedJobsPage"), tx("Việc đã lưu")) },
              { path: "candidate/profile", ...page(() => import("../pages/candidate/ProfilePage"), tx("Hồ sơ của tôi")) },
              { path: "candidate/settings", ...page(() => import("../pages/candidate/SettingsPage"), tx("Cài đặt")) },
              { path: "candidate/plan", ...page(() => import("../pages/candidate/PlanPage"), tx("Gói dịch vụ")) },
            ],
          },
        ],
      },

      // --- NHÓM 2: AUTHENTICATION (Dùng AuthLayout) ---
      {
        path: "/auth",
        element: <AuthLayout />,
        children: [
          { path: "login", ...page(() => import("../pages/auth/LoginPage"), tx("Đăng nhập")) },
          { path: "register", ...page(() => import("../pages/auth/RegisterPage"), tx("Đăng ký")) },
          { path: "forgot-password", ...page(() => import("../pages/auth/ForgotPasswordPage"), tx("Quên mật khẩu")) },
          { path: "reset-password", ...page(() => import("../pages/auth/ResetPasswordPage"), tx("Đặt lại mật khẩu")) },
        ],
      },

      // --- NHÓM 3: EMPLOYER (Dùng EmployerLayout) ---
      {
        path: "/employer",
        element: <EmployerLayout />,
        children: [
          { index: true, element: <Navigate to="/employer/dashboard" replace /> },
          { path: "dashboard", ...page(() => import("../pages/employer/DashboardPage"), tx("Tổng quan")) },
          { path: "profile", ...page(() => import("../pages/employer/CompanyProfilePage"), tx("Hồ sơ công ty")) },
          { path: "jobs", ...page(() => import("../pages/employer/JobManagementPage"), tx("Tin tuyển dụng")) },
          { path: "jobs/create", ...page(() => import("../pages/employer/JobCreatePage"), tx("Đăng tin mới")) },
          { path: "jobs/edit/:id", ...page(() => import("../pages/employer/JobEditPage"), tx("Sửa tin tuyển dụng")) },
          { path: "applications", ...page(() => import("../pages/employer/ApplicationListPage"), tx("Hồ sơ ứng tuyển")) },
          { path: "applications/:id", ...page(() => import("../pages/employer/ApplicationDetailPage"), tx("Chi tiết hồ sơ")) },
          { path: "calendar", ...page(() => import("../pages/employer/CalendarPage"), tx("Lịch")) },
          { path: "candidates/search", ...page(() => import("../pages/employer/CandidateSearchPage"), tx("Tìm ứng viên")) },
          { path: "candidates/:userId", ...page(() => import("../pages/employer/CandidateProfileViewPage"), tx("Hồ sơ ứng viên")) },
          { path: "settings", ...page(() => import("../pages/employer/SettingsPage"), tx("Cài đặt")) },
          { path: "plan", ...page(() => import("../pages/employer/PlanPage"), tx("Gói dịch vụ")) },
        ],
      },

      // --- NHÓM 4: ADMIN (Dùng AdminLayout) ---
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          // Tự động chuyển hướng /admin thành /admin/dashboard
          { index: true, element: <Navigate to="/admin/dashboard" replace /> },
          { path: "dashboard", ...page(() => import("../pages/admin/DashboardPage"), tx("Bảng điều khiển")) },
          { path: "users", ...page(() => import("../pages/admin/UserManagementPage"), tx("Tài khoản")) },
          { path: "jobs-moderation", ...page(() => import("../pages/admin/JobModerationPage"), tx("Duyệt tin tuyển dụng")) },
          { path: "company-moderation", ...page(() => import("../pages/admin/CompanyModerationPage"), tx("Duyệt doanh nghiệp")) },
          { path: "categories", ...page(() => import("../pages/admin/CategoryManagementPage"), tx("Danh mục")) },
          { path: "suggestions", ...page(() => import("../pages/admin/SuggestionModerationPage"), tx("Kỹ năng & ngôn ngữ")) },
          { path: "reports", ...page(() => import("../pages/admin/ReportExportPage"), tx("Báo cáo & thống kê")) },
        ],
      },

      // --- NHÓM 5: CV PRINT (route trần, không layout/auth — chỉ để headless browser bên backend-core
      // mở và chụp PDF, xem PlaywrightCvPdfExportAdapter; adapter chờ window.__WORKLIFY_SET_CV_DATA__
      // xuất hiện rồi mới bơm dữ liệu, vì mã của trang này giờ tải sau) ---
      { path: "/cv-print", ...page(() => import("../pages/candidate/CvPrintPage")) },
    ],
  },
]);
