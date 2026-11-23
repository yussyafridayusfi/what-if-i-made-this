import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoaderCircle, LockKeyhole } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { PhoneLookupPage } from './pages/PhoneLookupPage.jsx';
import { NumberTagsPage } from './pages/NumberTagsPage.jsx';
import { BatchLookupPage } from './pages/BatchLookupPage.jsx';
import { QuotaPage } from './pages/QuotaPage.jsx';
import { AccountsPage } from './pages/AccountsPage.jsx';
import { VerificationPage } from './pages/VerificationPage.jsx';
import { HistoryPage } from './pages/HistoryPage.jsx';
import { HistoryDetailPage } from './pages/HistoryDetailPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

/**
 * Full-screen splash shown while the local session is being checked.
 * The AppLayout and pages assume authentication is settled before rendering.
 */
function AuthSplash({ label = 'Checking your local session…' }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
        <LockKeyhole className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        {label}
      </div>
    </main>
  );
}

/**
 * Wraps every authenticated screen. While the session status is unknown it
 * renders a splash, and once settled it either renders the children or sends
 * the visitor to /login, preserving the attempted location for redirect back.
 */
function RequireAuth({ children }) {
  const { authenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthSplash />;
  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: { pathname: location.pathname } }} />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <LoginGate>
                  <LoginPage />
                </LoginGate>
              }
            />
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="/lookup" element={<PhoneLookupPage />} />
              <Route path="/tags" element={<NumberTagsPage />} />
              <Route path="/batch" element={<BatchLookupPage />} />
              <Route path="/quota" element={<QuotaPage />} />
              <Route path="/accounts" element={<AccountsPage />} />
              <Route path="/verification" element={<VerificationPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/history/:id" element={<HistoryDetailPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

/**
 * If an already-signed-in visitor opens /login directly, send them to the
 * workspace instead of showing the token form.
 */
function LoginGate({ children }) {
  const { authenticated, loading } = useAuth();

  if (loading) return <AuthSplash />;
  if (authenticated) return <Navigate to="/" replace />;
  return children;
}
