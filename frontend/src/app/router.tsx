import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RoleShell } from "../components/RoleShell";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { RedirectIfAuthed, RequireAuth, RequireOnboarding, RootRedirect, WelcomeRoute } from "../features/auth/guards";
import { OnboardingPage } from "../features/onboarding/OnboardingPage";
import { NotFoundPage } from "./NotFoundPage";

// Feature screens are split per route so the QR scanner (@zxing) and QR renderer
// (qrcode) only load when a staff or student actually opens those pages.
const AdminHomePage = lazy(() => import("../features/admin/AdminHomePage").then((m) => ({ default: m.AdminHomePage })));
const AdminRecapPage = lazy(() => import("../features/admin/AdminRecapPage").then((m) => ({ default: m.AdminRecapPage })));
const AdminMenuListPage = lazy(() => import("../features/menu/AdminMenuListPage").then((m) => ({ default: m.AdminMenuListPage })));
const MenuPage = lazy(() => import("../features/menu/MenuPage").then((m) => ({ default: m.MenuPage })));
const ProfilePage = lazy(() => import("../features/profile/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const StaffHomePage = lazy(() => import("../features/staff/StaffHomePage").then((m) => ({ default: m.StaffHomePage })));
const StaffRecapPage = lazy(() => import("../features/staff/StaffRecapPage").then((m) => ({ default: m.StaffRecapPage })));
const StaffQrPage = lazy(() => import("../features/qr/StaffQrPage").then((m) => ({ default: m.StaffQrPage })));
const StaffRequestPage = lazy(() => import("../features/qr/StaffRequestPage").then((m) => ({ default: m.StaffRequestPage })));
const StaffRequestsPage = lazy(() => import("../features/requests/StaffRequestsPage").then((m) => ({ default: m.StaffRequestsPage })));
const StaffClassesPage = lazy(() => import("../features/classes/StaffClassesPage").then((m) => ({ default: m.StaffClassesPage })));
const StudentHomePage = lazy(() => import("../features/student/StudentHomePage").then((m) => ({ default: m.StudentHomePage })));
const StudentScanPage = lazy(() => import("../features/student/StudentScanPage").then((m) => ({ default: m.StudentScanPage })));
const StudentRequestPage = lazy(() => import("../features/student/StudentRequestPage").then((m) => ({ default: m.StudentRequestPage })));
const StudentHistoryPage = lazy(() => import("../features/student/StudentHistoryPage").then((m) => ({ default: m.StudentHistoryPage })));
const MenuDetailPage = lazy(() => import("../features/menu/MenuDetailPage").then((m) => ({ default: m.MenuDetailPage })));

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/welcome" element={<WelcomeRoute><OnboardingPage /></WelcomeRoute>} />
        <Route path="/login" element={<RequireOnboarding><RedirectIfAuthed><LoginPage /></RedirectIfAuthed></RequireOnboarding>} />
        <Route path="/register" element={<RequireOnboarding><RedirectIfAuthed><RegisterPage /></RedirectIfAuthed></RequireOnboarding>} />

        <Route path="/admin" element={<RequireAuth roles={["ADMIN_DAPUR"]}><RoleShell /></RequireAuth>}>
          <Route index element={<AdminHomePage />} />
          <Route path="menu" element={<AdminMenuListPage />} />
          <Route path="menu/edit" element={<MenuPage />} />
          <Route path="rekap" element={<AdminRecapPage />} />
          <Route path="profil" element={<ProfilePage />} />
        </Route>

        <Route path="/staff" element={<RequireAuth roles={["STAFF_SEKOLAH"]}><RoleShell /></RequireAuth>}>
          <Route index element={<StaffHomePage />} />
          <Route path="qr" element={<StaffQrPage />} />
          <Route path="request" element={<StaffRequestPage />} />
          <Route path="menu" element={<MenuDetailPage />} />
          <Route path="requests" element={<StaffRequestsPage />} />
          <Route path="classes" element={<StaffClassesPage />} />
          <Route path="recap" element={<StaffRecapPage />} />
          <Route path="profil" element={<ProfilePage />} />
        </Route>

        <Route path="/siswa" element={<RequireAuth roles={["SISWA"]}><RoleShell /></RequireAuth>}>
          <Route index element={<StudentHomePage />} />
          <Route path="menu" element={<MenuDetailPage />} />
          <Route path="scan" element={<StudentScanPage />} />
          <Route path="scan/request" element={<StudentRequestPage />} />
          <Route path="riwayat" element={<StudentHistoryPage />} />
          <Route path="profil" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
