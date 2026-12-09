import { useEffect, useState } from 'preact/hooks';
import { apiFetch, clearAuthSession, getAuthSession, setAuthSession } from './api';
import AdminDashboard from './pages/AdminDashboard';
import B2BPortal from './pages/B2BPortal';
import LegalPage from './pages/LegalPage';
import LoginPage from './pages/LoginPage';
import Storefront from './pages/Storefront';
import TrackOrder from './pages/TrackOrder';
import Wishlist from './pages/Wishlist';

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname);
  const [auth, setAuth] = useState(() => getAuthSession());
  const [verifying, setVerifying] = useState(() => Boolean(getAuthSession()));

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const stored = getAuthSession();
    if (!stored) {
      setVerifying(false);
      return;
    }
    apiFetch('/api/auth/me')
      .then((res) => {
        if (res.authenticated && res.user) {
          const next = {
            ...stored,
            phone: res.user.phone,
            role: res.user.role,
            name: res.user.name || stored.name || '',
            area: res.user.area || stored.area || '',
            address: res.user.address || stored.address || '',
          };
          setAuthSession(next);
          setAuth(next);
        } else {
          clearAuthSession();
          setAuth(null);
        }
      })
      .catch(() => {
        // Keep cached session if offline
      })
      .finally(() => setVerifying(false));
  }, []);

  function navigate(to) {
    const targetPath = to.split('?')[0];
    if (
      (targetPath.startsWith('/admin') || targetPath.startsWith('/owner')) &&
      auth?.role !== 'owner'
    ) {
      window.history.replaceState({}, '', '/');
      setPath('/');
      window.scrollTo(0, 0);
      return;
    }
    window.history.pushState({}, '', to);
    setPath(targetPath);
    window.scrollTo(0, 0);
  }

  function handleLoginSuccess(session) {
    setAuth(session);
    if (session.role === 'owner') {
      window.history.replaceState({}, '', '/admin');
      setPath('/admin');
    } else {
      window.history.replaceState({}, '', '/');
      setPath('/');
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    clearAuthSession();
    setAuth(null);
    window.history.replaceState({}, '', '/');
    setPath('/');
  }

  // Public legal pages required for Play Store compliance
  if (path.startsWith('/privacy-policy')) {
    return <LegalPage type="privacy" onNavigate={navigate} />;
  }
  if (path.startsWith('/terms')) {
    return <LegalPage type="terms" onNavigate={navigate} />;
  }
  if (path.startsWith('/data-deletion')) {
    return <LegalPage type="deletion" onNavigate={navigate} />;
  }

  if (verifying) {
    return (
      <div class="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading Azeez Mart...
      </div>
    );
  }

  if (!auth) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} onNavigate={navigate} />;
  }

  // Strictly block customers from /admin or /owner
  if (path.startsWith('/admin') || path.startsWith('/owner')) {
    if (auth.role !== 'owner') {
      window.history.replaceState({}, '', '/');
      return <Storefront onNavigate={navigate} auth={auth} onLogout={handleLogout} />;
    }
    return <AdminDashboard onNavigate={navigate} auth={auth} onLogout={handleLogout} />;
  }

  if (path.startsWith('/track')) {
    return <TrackOrder onNavigate={navigate} auth={auth} />;
  }
  if (path.startsWith('/wishlist')) {
    return <Wishlist onNavigate={navigate} auth={auth} />;
  }
  if (path.startsWith('/b2b')) {
    return <B2BPortal onNavigate={navigate} auth={auth} />;
  }
  return <Storefront onNavigate={navigate} auth={auth} onLogout={handleLogout} />;
}
