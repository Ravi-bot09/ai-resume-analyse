import { NavLink } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { pages } from '@/lib/navigation';
import { Brand } from '../ui/Controls';
import { useAuthStore } from '@/store/authStore';
export function Avatar() {
  const user = useAuthStore((s) => s.user)!;
  return user.avatar ? (
    <img
      className="avatar"
      referrerPolicy="no-referrer"
      src={user.avatar}
      alt=""
      onError={(e) => {
        e.currentTarget.src = '/favicon.svg';
      }}
    />
  ) : (
    <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
  );
}
export default function Sidebar({ close, logout }: { close: () => void; logout: () => void }) {
  const user = useAuthStore((s) => s.user)!;
  const link = ([path, name, Icon]: (typeof pages)[number]) => (
    <NavLink key={path} title={name} to={path} onClick={close}>
      <Icon />
      <span>{name}</span>
    </NavLink>
  );
  return (
    <aside>
      <div className="row">
        <Brand />
        <button className="mobile icon" onClick={close} aria-label="Close navigation">
          <X />
        </button>
      </div>
      <nav>{pages.slice(0, 7).map(link)}</nav>
      <nav className="bottom">
        {user.role === 'admin' && link(pages[8])}
        {link(pages[7])}
        <div className="account">
          <Avatar />
          <div>
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button className="icon" aria-label="Sign out" onClick={logout}>
            <LogOut />
          </button>
        </div>
      </nav>
    </aside>
  );
}
