import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { BarChart3, LayoutDashboard, LogOut, Menu, MessageSquare, Shield, Users, X } from 'lucide-react';
import { auth, db } from '../lib/firebase';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  createdAt: any;
  wellness_score: number;
  streak: number;
  emailVerified?: boolean;
}
export interface AdminContext { users: AdminUser[]; loading: boolean; error: string; reload: () => Promise<void> }

const items = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/users', label: 'Users', icon: Users },
  { to: '/community', label: 'Community', icon: MessageSquare },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="grid gap-1">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'}`
          }
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

const Brand = () => (
  <div className="flex items-center gap-3">
    <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary"><Shield className="h-5 w-5 text-primary-foreground" aria-hidden="true" /></span>
    <span className="font-display text-lg font-semibold">Serenity Admin</span>
  </div>
);

export default function AdminLayout() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      setError('');
      const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
      setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as AdminUser[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const signOutButton = (
    <button onClick={() => signOut(auth)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10">
      <LogOut className="h-5 w-5" aria-hidden="true" />Sign out
    </button>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop: the sidebar stays put, only the page content scrolls */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card p-4 lg:flex">
        <div className="px-2 pb-5 pt-2"><Brand /></div>
        <div className="flex-1 overflow-y-auto"><Nav /></div>
        <div className="border-t border-border pt-3">{signOutButton}</div>
      </aside>

      {/* Phones and tablets */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 lg:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-secondary"><Menu className="h-5 w-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-card p-4 shadow-xl">
            <div className="flex items-center justify-between px-2 pb-5 pt-2"><Brand /><button onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-secondary"><X className="h-5 w-5" /></button></div>
            <div className="flex-1 overflow-y-auto"><Nav onNavigate={() => setOpen(false)} /></div>
            <div className="border-t border-border pt-3">{signOutButton}</div>
          </div>
        </div>
      )}

      <main className="min-w-0 lg:pl-64">
        <Outlet context={{ users, loading, error, reload } satisfies AdminContext} />
      </main>
    </div>
  );
}
