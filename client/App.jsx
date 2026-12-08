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
import Files from './pages/Files';
import Transfers from './pages/Transfers';
import Library from './pages/Library';
import Emergency from './pages/Emergency';
import NetworkFix from './pages/NetworkFix';
import Backup from './pages/Backup';
import Bundles from './pages/Bundles';
import Security from './pages/Security';
import PinRecovery from './pages/PinRecovery';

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

const PROTECTED_ROUTES = [
  { path: '/dashboard', element: <Dashboard /> },
  { path: '/autofix', element: <AutoFix /> },
  { path: '/centre/:category', element: <Centre /> },
  { path: '/flash', element: <Flash /> },
  { path: '/imei', element: <Imei /> },
  { path: '/tracker', element: <Tracker /> },
  { path: '/marketplace', element: <Marketplace /> },
  { path: '/license', element: <LicensePage /> },
  { path: '/support', element: <Support /> },
  { path: '/files', element: <Files /> },
  { path: '/transfers', element: <Transfers /> },
  { path: '/library', element: <Library /> },
  { path: '/emergency', element: <Emergency /> },
  { path: '/network-fix', element: <NetworkFix /> },
  { path: '/backup', element: <Backup /> },
  { path: '/bundles', element: <Bundles /> },
  { path: '/security', element: <Security /> },
  { path: '/pin-recovery', element: <PinRecovery /> },
];

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/activate" element={<Activate />} />
            {PROTECTED_ROUTES.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={<Protected>{route.element}</Protected>}
              />
            ))}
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
