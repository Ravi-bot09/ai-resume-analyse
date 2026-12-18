import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
export default function GoogleCallbackPage() {
  const { user, isLoading } = useAuthStore();
  return isLoading ? (
    <main className="center">Signing in…</main>
  ) : (
    <Navigate to={user ? '/dashboard' : '/login?error=google'} replace />
  );
}
