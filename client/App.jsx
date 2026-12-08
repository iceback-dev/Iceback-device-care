import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Shell from './components/Shell';
import { Loading } from './components/ui';
import Landing from './pages/Landing';
import Activate from './pages/Activate';
import Dashboard from './pages/Dashboard';
import AutoFix from './pages/AutoFix';
import Centre from './pages/Centre';
import Flash from './pages/Flash';
import Imei from './pages/Imei';
import Tracker from './pages/Tracker';
import Marketplace from './pages/Marketplace';
import LicensePage from './pages/LicensePage';
import Support from './pages/Support';
import Admin from './pages/Admin';

function Protected({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="container page">
        <Loading label="Checking your license" />
      </div>
    );
  }
  if (!user) return <Navigate to="/activate" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

function NotFound() {
  return (
    <div className="container page">
      <div className="card center-narrow" style={{ textAlign: 'center' }}>
        <h2 className="page-title">Page not found</h2>
        <p className="muted small" style={{ marginTop: 8 }}>
          That page does not exist. Head back to your dashboard.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/activate" element={<Activate />} />
            <Route
              path="/dashboard"
              element={
                <Protected>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="/autofix"
              element={
                <Protected>
                  <AutoFix />
                </Protected>
              }
            />
            <Route
              path="/centre/:category"
              element={
                <Protected>
                  <Centre />
                </Protected>
              }
            />
            <Route
              path="/flash"
              element={
                <Protected>
                  <Flash />
                </Protected>
              }
            />
            <Route
              path="/imei"
              element={
                <Protected>
                  <Imei />
                </Protected>
              }
            />
            <Route
              path="/tracker"
              element={
                <Protected>
                  <Tracker />
                </Protected>
              }
            />
            <Route
              path="/marketplace"
              element={
                <Protected>
                  <Marketplace />
                </Protected>
              }
            />
            <Route
              path="/license"
              element={
                <Protected>
                  <LicensePage />
                </Protected>
              }
            />
            <Route
              path="/support"
              element={
                <Protected>
                  <Support />
                </Protected>
              }
            />
            <Route
              path="/admin"
              element={
                <Protected adminOnly>
                  <Admin />
                </Protected>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Shell>
      </AuthProvider>
    </BrowserRouter>
  );
}
