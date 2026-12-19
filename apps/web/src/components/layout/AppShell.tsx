import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { LayoutDashboard, LogOut, MessageCircle, UserRound } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useGuestData } from '../../hooks/useFinance';
import { guestHasData } from '../../lib/guestStore';
import { initialsFromEmail } from '../../lib/format';
import { Logo, PiggyMark } from '../ui/Logo';
import { GuestBanner } from './GuestBanner';
import { ImportGuestDataDialog } from './ImportGuestDataDialog';
import { MusicPlayer } from '../dashboard/MusicPlayer';

const NAV_ITEMS = [
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
] as const;

export function AppShell(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { user, guestMode, signOut } = useAuth();
  const toast = useToast();
  const guestData = useGuestData();
  const [importOpen, setImportOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const dismissKey = user ? `pocket-roast:import-dismissed:${user.id}` : null;
  const shouldOfferImport = Boolean(user && guestHasData(guestData));

  useEffect(() => {
    if (!shouldOfferImport || !dismissKey) {
      setImportOpen(false);
      return;
    }
    let dismissed = false;
    try {
      dismissed = window.sessionStorage.getItem(dismissKey) === '1';
    } catch {
      dismissed = false;
    }
    if (!dismissed) setImportOpen(true);
  }, [shouldOfferImport, dismissKey]);

  function dismissImport(): void {
    if (dismissKey) {
      try {
        window.sessionStorage.setItem(dismissKey, '1');
      } catch {
        // Session storage unavailable; dialog simply closes for this page view.
      }
    }
    setImportOpen(false);
  }

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    try {
      await signOut();
      toast.info('Logged out. Your account data is safe.');
      navigate('/', { replace: true });
    } catch {
      toast.error('Could not log out cleanly. Please refresh and try again.');
    } finally {
      setSigningOut(false);
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400 ${
      isActive ? 'bg-royal-50 text-royal-700 shadow-sm ring-1 ring-royal-100' : 'text-navy-600 hover:bg-navy-50 hover:text-navy'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }): string =>
    `flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition ${
      isActive ? 'text-royal-700' : 'text-navy-500'
    }`;

  return (
    <div className="min-h-screen bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-navy-100 bg-white px-4 py-5 md:flex">
        <div className="px-2">
          <Logo />
        </div>

        <nav className="mt-8 flex-1 space-y-1" aria-label="App navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={navLinkClass}>
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3">
          {user ? (
            <>
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-royal-600 text-xs font-bold text-white">
                  {initialsFromEmail(user.email ?? 'you')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-navy">{user.email ?? 'Signed-in student'}</p>
                  <p className="text-[11px] text-emerald-700">Synced to your account</p>
                </div>
              </div>
              <button type="button" onClick={handleSignOut} disabled={signingOut} className="btn-secondary btn-sm mt-3 w-full">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {signingOut ? 'Logging out…' : 'Log out'}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-royal-600 shadow-sm">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-navy">{guestMode ? 'Guest mode' : 'Not signed in'}</p>
                  <p className="text-[11px] text-navy-500">Saved on this browser only</p>
                </div>
              </div>
              <NavLink to="/signup" className="btn-primary btn-sm mt-3 w-full">
                Create account to sync
              </NavLink>
            </>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-navy-100 bg-white/90 px-4 backdrop-blur-xl md:hidden">
        <span className="inline-flex items-center gap-2">
          <PiggyMark className="h-8 w-8" />
          <span className="font-display text-base font-extrabold tracking-tight text-navy">Pocket Roast</span>
        </span>
        {user ? (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="btn-ghost btn-sm"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </button>
        ) : (
          <NavLink to="/signup" className="btn-primary btn-sm">
            Create account
          </NavLink>
        )}
      </header>

      <main className="md:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-5 sm:px-6 md:pb-16 lg:px-8">
          {!user && guestMode ? <GuestBanner /> : null}
          <motion.div
            key={location.pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        aria-label="Mobile app navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} className={mobileNavClass}>
              <Icon className="h-5 w-5" aria-hidden="true" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <ImportGuestDataDialog open={importOpen} onClose={dismissImport} />
      <MusicPlayer />
    </div>
  );
}
