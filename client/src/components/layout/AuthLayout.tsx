import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Brand, Theme } from '../ui/Controls';
import { useAuthStore } from '@/store/authStore';
export default function AuthLayout() {
  const { user, isLoading } = useAuthStore();
  const from = useLocation().state?.from;
  const destination =
    typeof from === 'string' && /^\/trial\?tool=(resume|match|interview)$/.test(from)
      ? from
      : '/dashboard';
  return user ? (
    <Navigate to={destination} replace />
  ) : (
    <main className="center auth">
      <div className="corner">
        <Theme />
      </div>
      <Brand />
      {isLoading ? <p role="status">Connecting to your workspace…</p> : <Outlet />}
    </main>
  );
}
