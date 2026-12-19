import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { PiggyMark } from '../ui/Logo';

export function RequireAppAccess({ children }: { children: ReactNode }): JSX.Element {
  const { user, loading, guestMode } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center" role="status">
        <PiggyMark className="h-14 w-14 animate-float" />
        <div className="flex items-center gap-2 text-sm font-medium text-navy-500">
          <Loader2 className="h-4 w-4 animate-spin text-royal-600" aria-hidden="true" />
          Checking your session…
        </div>
      </div>
    );
  }

  if (!user && !guestMode) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
