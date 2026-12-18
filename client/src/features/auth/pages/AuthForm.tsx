import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import {
  loginSchema,
  signupSchema,
  resetPasswordSchema,
  forgotPasswordSchema,
  type IAuthResponse,
} from 'shared';
import api, { baseURL } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { formValues, useConfig } from '@/lib/data';
import { Failure, Pending } from '@/components/ui/Controls';

const forms = {
  login: ['Welcome back', 'Log in', loginSchema],
  signup: ['Create your account', 'Create account', signupSchema],
  'forgot-password': ['Forgot your password?', 'Send reset link', forgotPasswordSchema],
  'reset-password': ['Choose a new password', 'Reset password', resetPasswordSchema],
} as const;
function Password({ confirm = false, login = false }) {
  const [show, set] = useState(false);
  return (
    <label>
      {confirm ? 'Confirm password' : 'Password'}
      <div className="password">
        <input
          required
          type={show ? 'text' : 'password'}
          name={confirm ? 'confirmPassword' : 'password'}
          autoComplete={login ? 'current-password' : 'new-password'}
        />
        <button
          className="icon"
          type="button"
          aria-label={(show ? 'Hide' : 'Show') + (confirm ? ' confirmation' : ' password')}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </label>
  );
}
export default function AuthForm({ mode }: { mode: keyof typeof forms }) {
  const config = useConfig();
  const { token } = useParams();
  const location = useLocation();
  const [title, action, schema] = forms[mode];
  const login = mode === 'login',
    signup = mode === 'signup',
    forgot = mode === 'forgot-password';
  const request = useMutation({
    mutationFn: async (fields: Record<string, string>) => {
      const valid = schema.safeParse(fields);
      if (!valid.success) throw new Error(valid.error.issues[0].message);
      const url =
        '/auth/' + mode + (mode === 'reset-password' ? '/' + encodeURIComponent(token || '') : '');
      const { data } = await api.post<{ data: IAuthResponse }>(url, valid.data);
      if (login || signup) {
        useAuthStore.getState().setAuth(data.data.user, data.data.accessToken);
      }
    },
  });
  return (
    <section className="card stack">
      <h1>{title}</h1>
      {location.search.includes('error=') && (
        <p role="alert">Google sign-in failed. Try your original sign-in method.</p>
      )}
      {request.isSuccess && !login && !signup ? (
        <p role="status">
          {forgot
            ? 'If eligible, check your inbox for the reset link. Contact support if it does not arrive.'
            : 'Password updated. Log in with your new password.'}
        </p>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            request.mutate(formValues(e.currentTarget));
          }}
        >
          {signup && (
            <label>
              Full name
              <input name="name" required autoComplete="name" maxLength={50} />
            </label>
          )}
          {(login || signup || forgot) && (
            <label>
              Email
              <input type="email" name="email" autoComplete="email" required />
            </label>
          )}
          {!forgot && <Password login={login} />}
          {!forgot && !login && (
            <>
              <small>Use at least 6 characters with an uppercase letter and a number.</small>
              <Password confirm />
            </>
          )}
          {login && <Link to="/forgot-password">Forgot password?</Link>}
          <Failure error={request.error} />
          {forgot && config.data && !config.data.emailEnabled ? (
            <p role="status">
              Password recovery email is unavailable. Contact the workspace administrator.
            </p>
          ) : (
            <Pending busy={request.isPending}>{action}</Pending>
          )}
          {(login || signup) && config.data?.googleEnabled && (
            <a className="btn" href={baseURL + '/auth/google'}>
              Continue with Google
            </a>
          )}
        </form>
      )}
      <p>
        {login ? 'New to CareerAI? ' : signup ? 'Already registered? ' : ''}
        <Link state={location.state} to={login ? '/signup' : '/login'}>
          {login ? 'Create account' : 'Back to login'}
        </Link>
      </p>
      {(login || signup) && !location.state?.from?.startsWith('/trial') && (
        <Link to="/trial">Try as guest</Link>
      )}
    </section>
  );
}
