import { lazy, Suspense, useEffect } from 'react';
import { useLocation, BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { restore } from '@/lib/api';
import Landing from './features/Landing';
import { useState } from 'react';
import { Failure } from '@/components/ui/Controls';

// Layouts
import AuthLayout from '@/components/layout/AuthLayout';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { GlobalErrorBoundary } from '@/components/ErrorBoundary';

// Pages
const TrialPage = lazy(() => import('@/features/trial/TrialPage'));
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const SignupPage = lazy(() => import('@/features/auth/pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'));
const GoogleCallbackPage = lazy(() => import('@/features/auth/pages/GoogleCallbackPage'));
const ProfilePage = lazy(() => import('@/features/auth/pages/ProfilePage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const ResumeListPage = lazy(() => import('@/features/resume/pages/ResumeListPage'));
const ATSAnalyzerPage = lazy(() => import('@/features/ats-analyzer/pages/ATSAnalyzerPage'));
const JDMatcherPage = lazy(() => import('@/features/jd-matcher/pages/JDMatcherPage'));
const MockInterviewPage = lazy(() => import('@/features/mock-interview/pages/MockInterviewPage'));
const LearningPage = lazy(() => import('@/features/learning/pages/LearningPage'));
const RAGPage = lazy(() => import('@/features/rag/pages/RAGPage'));
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage'));

export default function App() {
  return (
    <GlobalErrorBoundary>
      <BrowserRouter>
        <SessionRoutes />
      </BrowserRouter>
    </GlobalErrorBoundary>
  );
}
function SessionRoutes() {
  const location = useLocation();
  const dark = useAuthStore((s) => s.isDarkMode);
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    restore().catch(setError);
  }, []);
  return (
    <Suspense fallback={<main className="center">Loading…</main>}>
      <Toaster
        toastOptions={{
          style: {
            background: 'var(--surface)',
            color: 'var(--fg)',
            border: '1px solid var(--border)',
          },
        }}
      />
      {error && location.pathname !== '/' ? (
        <main className="center">
          <h1>Unable to connect</h1>
          <Failure error={error} retry={() => window.location.reload()} />
          <a href="/">Home</a>
        </main>
      ) : (
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/trial" element={<TrialPage />} />
          {/* Public Auth Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          </Route>
          <Route path="/auth/callback" element={<GoogleCallbackPage />} />

          {/* Protected App Routes */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/resumes" element={<ResumeListPage />} />
            <Route path="/ats-analyzer" element={<ATSAnalyzerPage />} />
            <Route path="/jd-matcher" element={<JDMatcherPage />} />
            <Route path="/mock-interview" element={<MockInterviewPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/rag" element={<RAGPage />} />
            <Route path="/settings" element={<ProfilePage />} />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      )}
    </Suspense>
  );
}
