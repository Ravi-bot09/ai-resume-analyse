import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun, X, LoaderCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { message } from '@/lib/api';
import { useConfig } from '@/lib/data';

export function Brand() {
  return (
    <Link className="brand" to="/">
      <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32">
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path d="M6 22 13 9h4l-7 13zm7 0 7-13h4l-7 13zm7 0 4-7 3 7z" fill="var(--surface)" />
      </svg>
      <span>CareerAI</span>
    </Link>
  );
}
export function Theme() {
  const { toggleDarkMode, isDarkMode } = useAuthStore();
  return (
    <button
      className="icon"
      aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleDarkMode}
    >
      {isDarkMode ? <Sun /> : <Moon />}
    </button>
  );
}
export function AIPending(props: Parameters<typeof Pending>[0]) {
  const config = useConfig();
  return !config.data || config.data.aiPolicy === 'off' ? (
    <button className="primary" disabled>
      {props.children}
    </button>
  ) : (
    <Pending {...props} />
  );
}
export function Pending({
  busy,
  label = 'Working…',
  children,
}: {
  busy: boolean;
  label?: string;
  children: ReactNode;
}) {
  return (
    <button className="primary" disabled={busy}>
      {busy ? (
        <>
          <LoaderCircle className="spin" />
          {label}
        </>
      ) : (
        children
      )}
    </button>
  );
}
export function Failure({ error, retry }: { error: unknown; retry?: () => void }) {
  return error ? (
    <div role="alert">
      {message(error)}{' '}
      {retry && (
        <button onClick={retry} type="button">
          Retry
        </button>
      )}
    </div>
  ) : null;
}
export function State({
  query,
}: {
  query: { isLoading: boolean; error: unknown; refetch: () => unknown };
}) {
  return query.isLoading ? (
    <div role="status" className="skeleton">
      Loading…
    </div>
  ) : (
    <Failure error={query.error} retry={query.refetch} />
  );
}
export function AINotice() {
  const q = useConfig();
  return q.data ? (
    <p className="hint">
      {q.data.aiPolicy === 'off'
        ? 'AI is disabled on this server. You can still review saved work.'
        : q.data.aiPolicy === 'synthetic'
          ? 'Testing only. Send synthetic examples to Gemini. Never enter real or confidential information.'
          : 'This action sends the submitted material to Gemini. Only share information you have permission to use.'}
    </p>
  ) : (
    <State query={q} />
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-heading" onCancel={close}>
      <div className="row">
        <h2 id="dialog-heading">{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Points({ title, items }: { title: string; items?: string[] }) {
  return items?.length ? (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
    </div>
  ) : null;
}
export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="row">
        <span>{label}</span>
        <strong>{Math.round(value)}%</strong>
      </div>
      <progress aria-label={label} value={value} max={100} />
    </div>
  );
}
