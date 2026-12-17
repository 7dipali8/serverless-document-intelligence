import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./hooks/AuthProvider";
import { useAuth } from "./hooks/useAuth";
import { ThemeProvider } from "./hooks/ThemeProvider";
import { MainLayout } from "./components/layout/MainLayout";
import { Loader } from "./components/common/Loader";
import { LoginPage } from "./pages/Login";
import { RegisterPage } from "./pages/Register";
import { ForgotPasswordPage } from "./pages/ForgotPassword";

const DashboardPage = lazy(() =>
  import("./pages/Dashboard").then((m) => ({ default: m.DashboardPage }))
);
const UploadPage = lazy(() =>
  import("./pages/Upload").then((m) => ({ default: m.UploadPage }))
);
const DocumentsPage = lazy(() =>
  import("./pages/Documents").then((m) => ({ default: m.DocumentsPage }))
);
const DocumentDetailsPage = lazy(() =>
  import("./pages/DocumentDetails").then((m) => ({
    default: m.DocumentDetailsPage,
  }))
);
const SharedDocumentsPage = lazy(() =>
  import("./pages/SharedDocuments").then((m) => ({
    default: m.SharedDocumentsPage,
  }))
);
const ProcessingMonitorPage = lazy(() =>
  import("./pages/ProcessingMonitor").then((m) => ({
    default: m.ProcessingMonitorPage,
  }))
);
const ExtractedDataPage = lazy(() =>
  import("./pages/ExtractedData").then((m) => ({
    default: m.ExtractedDataPage,
  }))
);
const NotificationsPage = lazy(() =>
  import("./pages/Notifications").then((m) => ({
    default: m.NotificationsPage,
  }))
);
const ProfilePage = lazy(() =>
  import("./pages/Profile").then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import("./pages/Settings").then((m) => ({ default: m.SettingsPage }))
);
const HelpAboutPage = lazy(() =>
  import("./pages/HelpAbout").then((m) => ({ default: m.HelpAboutPage }))
);

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Suspense fallback={<Loader label="Loading workspace..." />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/documents/:documentId" element={<DocumentDetailsPage />} />
          <Route path="/shared" element={<SharedDocumentsPage />} />
          <Route path="/monitor" element={<ProcessingMonitorPage />} />
          <Route path="/extracted" element={<ExtractedDataPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpAboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
