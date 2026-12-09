import { useEffect, useState } from 'preact/hooks';
import AdminDashboard from './pages/AdminDashboard';
import B2BPortal from './pages/B2BPortal';
import LegalPage from './pages/LegalPage';
import Storefront from './pages/Storefront';
import TrackOrder from './pages/TrackOrder';
import Wishlist from './pages/Wishlist';

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(to) {
    window.history.pushState({}, '', to);
    setPath(to.split('?')[0]);
    window.scrollTo(0, 0);
  }

  if (path.startsWith('/admin')) {
    return <AdminDashboard onNavigate={navigate} />;
  }
  if (path.startsWith('/track')) {
    return <TrackOrder onNavigate={navigate} />;
  }
  if (path.startsWith('/wishlist')) {
    return <Wishlist onNavigate={navigate} />;
  }
  if (path.startsWith('/b2b')) {
    return <B2BPortal onNavigate={navigate} />;
  }
  if (path.startsWith('/privacy-policy')) {
    return <LegalPage type="privacy" onNavigate={navigate} />;
  }
  if (path.startsWith('/terms')) {
    return <LegalPage type="terms" onNavigate={navigate} />;
  }
  if (path.startsWith('/data-deletion')) {
    return <LegalPage type="deletion" onNavigate={navigate} />;
  }
  return <Storefront onNavigate={navigate} />;
}
