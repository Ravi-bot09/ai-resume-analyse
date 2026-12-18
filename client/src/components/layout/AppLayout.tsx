import { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Menu, PanelLeft, Plus, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import api, { message } from '@/lib/api';
import { pages } from '@/lib/navigation';
import Sidebar, { Avatar } from './Sidebar';
import { Theme } from '../ui/Controls';

export default function AppLayout() {
  const { logout, toggleSidebar, isSidebarCollapsed } = useAuthStore();
  const menu = useRef<HTMLDetailsElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const { pathname } = useLocation();
  const title = pages.find(([path]) => path === pathname)?.[1];
  useEffect(() => {
    document.title = title + ' · CareerAI';
    const outside = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener('click', outside);
    return () => document.removeEventListener('click', outside);
  }, [title]);
  async function signOut() {
    if (busy) return;
    setBusy(true);
    try {
      await api.post('/auth/logout');
      logout();
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  }
  const sidebar = <Sidebar logout={signOut} close={() => drawer.current?.close()} />;
  return (
    <div className={'shell ' + (isSidebarCollapsed ? 'collapsed' : '')}>
      <div className="desktop">{sidebar}</div>
      <dialog
        className="drawer"
        ref={drawer}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        {sidebar}
      </dialog>
      <div className="workspace">
        <header>
          <div className="inline">
            <button className="icon desktop" aria-label="Toggle sidebar" onClick={toggleSidebar}>
              <PanelLeft />
            </button>
            <button
              className="icon mobile"
              aria-label="Open navigation"
              onClick={() => drawer.current?.showModal()}
            >
              <Menu />
            </button>
            <h1>{title}</h1>
          </div>
          <div className="inline">
            {pathname === '/dashboard' && (
              <Link className="btn desktop" to="/resumes">
                <Plus />
                Add resume
              </Link>
            )}
            <Theme />
            <details
              className="profile"
              ref={menu}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.open = false;
                  e.currentTarget.querySelector('summary')?.focus();
                }
              }}
            >
              <summary aria-label="Profile menu">
                <Avatar />
                <ChevronDown />
              </summary>
              <div>
                <Link to="/settings" onClick={() => (menu.current!.open = false)}>
                  Settings
                </Link>
                <button disabled={busy} onClick={signOut}>
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>
        <main className="content" key={pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
