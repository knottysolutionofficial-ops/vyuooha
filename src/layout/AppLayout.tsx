import { useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { hasBranch, seesBothBranches } from '../auth/access';
import { useAuth } from '../auth/AuthContext';
import type { BranchFilter } from '../types/lead';
import { lastBranch } from './chosenBranch';
import { PageLinks } from './PageLinks';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface LayoutContext {
  branch: BranchFilter;
  /** The branch as text for page headings. */
  place: string;
}

export function useLayout(): LayoutContext {
  return useOutletContext<LayoutContext>();
}

/** The signed-in frame. Anyone not signed in goes to the login page. */
export function AppLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { pathname, state }: { pathname: string; state: unknown } = useLocation();
  const arrivedAt = useRef('');

  useEffect(() => {
    if (arrivedAt.current === pathname) return; // a #link within the page scrolls by itself
    arrivedAt.current = pathname;
    const id =
      state && typeof state === 'object' && 'section' in state && typeof state.section === 'string'
        ? state.section
        : '';
    const section = document.getElementById(id);
    if (section) section.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, state]);

  useEffect(() => {
    if (!menuOpen) return;
    const button = menuButton.current;
    document.querySelector<HTMLButtonElement>('#sidebar button')?.focus();

    const close = () => setMenuOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    // The drawer only exists on small screens (same width as in styles.css).
    const desktop = window.matchMedia('(min-width: 901px)');
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', close);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', close);
      button?.focus();
    };
  }, [menuOpen]);

  if (!user) return <Navigate to="/login" replace />;
  if (!hasBranch(user)) return <Navigate to="/welcome" replace />;

  // The MD and managers see the branch they chose after the login, admins and artists their own
  const branch = seesBothBranches(user.role) ? lastBranch(user.userId) : user.branch;
  if (!branch) return <Navigate to="/welcome" replace />;

  return (
    <div className="app">
      <Sidebar branch={branch} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}
      <div className="app-body" inert={menuOpen}>
        <TopBar
          branch={branch}
          menuOpen={menuOpen}
          onMenuOpen={() => setMenuOpen(true)}
          menuButtonRef={menuButton}
        />
        <main>
          {/* The dashboard has the date there instead */}
          {pathname !== '/dashboard' && <PageLinks branch={branch} />}
          <Outlet context={
              { branch, place: branch === 'All' ? 'All branches' : branch } satisfies LayoutContext
            }
           />
        </main>
      </div>
    </div>
  );
}
