import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { DesktopSidebar, MobileDrawer } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';
import { WorkspaceProvider } from '../context/WorkspaceContext.jsx';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  return (
    <WorkspaceProvider>
      <div className="min-h-screen">
        <DesktopSidebar />
        <div className="lg:pl-[272px]">
          <Topbar onOpenMenu={() => setMenuOpen(true)} />
          <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <Outlet />
          </main>
          <footer className="mx-auto w-full max-w-[1440px] px-4 pb-8 pt-2 text-xs leading-relaxed text-slate-400 sm:px-6 lg:px-8">
            GetContact WebOS is an independent local interface and is not affiliated with GetContact. Results may
            contain personal data. Keep them secure and delete them when no longer needed.
          </footer>
        </div>
        <MobileDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      </div>
    </WorkspaceProvider>
  );
}
