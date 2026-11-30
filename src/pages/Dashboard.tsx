import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { collection, getCountFromServer, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { Activity, Flame, Heart, MessageSquare, TrendingUp, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../lib/firebase';
import { formatDate } from '../lib/utils';
import type { AdminContext, AdminUser } from '../components/AdminLayout';

const toDate = (v: any): Date | null => {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = new Date(v);
  return Number.isNaN(+d) ? null : d;
};
const first = (u: AdminUser) => (u.name || u.email || 'User').trim();
const initials = (u: AdminUser) => first(u).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const BANDS = [
  { label: 'Thriving (75+)', min: 75, color: 'hsl(142 29% 46%)' },
  { label: 'Steady (50-74)', min: 50, color: 'hsl(162 22% 50%)' },
  { label: 'Needs support (25-49)', min: 25, color: 'hsl(31 72% 58%)' },
  { label: 'At risk (under 25)', min: 0, color: 'hsl(0 75% 60%)' },
];

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function Person({ u, right, sub }: { u: AdminUser; right: React.ReactNode; sub?: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{initials(u)}</span>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{first(u)}</p><p className="truncate text-xs text-muted-foreground">{sub ?? u.email}</p></div>
      <div className="shrink-0 text-right text-sm font-semibold">{right}</div>
    </li>
  );
}

export default function Dashboard() {
  const { users, loading, error } = useOutletContext<AdminContext>();
  const [counts, setCounts] = useState({ discussions: 0, groups: 0 });
  const [recent, setRecent] = useState<{ id: string; title: string; author: string; createdAt: any }[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [d, g] = await Promise.all([getCountFromServer(collection(db, 'community_discussions')), getCountFromServer(collection(db, 'support_groups'))]);
        setCounts({ discussions: d.data().count, groups: g.data().count });
        const snap = await getDocs(query(collection(db, 'community_discussions'), orderBy('createdAt', 'desc'), limit(5)));
        setRecent(snap.docs.map((x) => { const v: any = x.data(); return { id: x.id, title: v.title || v.content || 'Untitled discussion', author: v.authorName || v.author || v.userName || 'Member', createdAt: v.createdAt }; }));
      } catch { /* the cards fall back to zero and the list stays empty */ }
    })();
  }, []);

  const m = useMemo(() => {
    const scored = users.map((u) => ({ ...u, score: Number(u.wellness_score || 0), streak: Number(u.streak || 0) }));
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - (7 - i) * 7 + 7);
      const start = new Date(end); start.setDate(start.getDate() - 7);
      return { week: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), start, end, signups: 0 };
    });
    scored.forEach((u) => { const d = toDate(u.createdAt); const w = d && weeks.find((x) => d > x.start && d <= x.end); if (w) w.signups += 1; });
    const bands = BANDS.map((b, i) => ({ ...b, value: scored.filter((u) => u.score >= b.min && (i === 0 || u.score < BANDS[i - 1].min)).length }));
    const active = scored.filter((u) => u.streak > 0);
    const avg = scored.length ? Math.round(scored.reduce((s, u) => s + u.score, 0) / scored.length) : 0;
    return {
      weeks, bands, avg, active: active.length,
      top: [...scored].sort((a, b) => b.score - a.score).slice(0, 5),
      streaks: [...scored].sort((a, b) => b.streak - a.streak).filter((u) => u.streak > 0).slice(0, 5),
      attention: scored.filter((u) => u.score < 40 || (u.score < 60 && u.streak === 0)).sort((a, b) => a.score - b.score).slice(0, 5),
      newest: scored.slice(0, 5),
    };
  }, [users]);

  if (loading) return <div className="grid h-[60vh] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" role="status" aria-label="Loading" /></div>;

  const stats = [
    { label: 'Registered users', value: users.length, icon: Users },
    { label: 'Active now (streak)', value: m.active, icon: Flame },
    { label: 'Average wellness score', value: `${m.avg}/100`, icon: TrendingUp },
    { label: 'Discussions', value: counts.discussions, icon: MessageSquare },
    { label: 'Support groups', value: counts.groups, icon: Heart },
    { label: 'Engagement rate', value: users.length ? `${Math.round((m.active / users.length) * 100)}%` : '0%', icon: Activity },
  ];

  return (
    <div className="mx-auto grid max-w-7xl gap-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-muted-foreground">How people are doing on Serenity, and who might need a nudge.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="min-w-0 border-l-2 border-primary/50 pl-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" /><span className="truncate">{label}</span></dt>
            <dd className="mt-1 font-display text-3xl font-semibold">{typeof value === 'number' ? value.toLocaleString() : value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="New sign-ups, last 8 weeks">
          <div className="h-64" role="img" aria-label="Bar chart of new sign-ups per week">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.weeks} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(36 22% 86%)" />
                <XAxis dataKey="week" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip cursor={{ fill: 'hsl(38 28% 91%)' }} contentStyle={{ borderRadius: 8, border: '1px solid hsl(36 22% 82%)' }} />
                <Bar dataKey="signups" name="Sign-ups" fill="hsl(140 16% 38%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Wellness score spread">
          {users.length === 0 ? <p className="text-sm text-muted-foreground">No users yet.</p> : (
            <div className="flex flex-wrap items-center gap-4">
              <div className="h-40 w-40 shrink-0" role="img" aria-label="Donut chart of users by wellness band">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={m.bands} dataKey="value" nameKey="label" innerRadius={44} outerRadius={70} strokeWidth={2}>{m.bands.map((b) => <Cell key={b.label} fill={b.color} />)}</Pie><Tooltip /></PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="grid gap-2 text-sm">{m.bands.map((b) => <li key={b.label} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: b.color }} /><span>{b.label}</span><b className="ml-auto pl-3">{b.value}</b></li>)}</ul>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Highest wellness scores"><ul className="divide-y divide-border">{m.top.length ? m.top.map((u) => <Person key={u.id} u={u} right={`${u.score}/100`} />) : <li className="text-sm text-muted-foreground">No scores yet.</li>}</ul></Panel>
        <Panel title="Longest streaks"><ul className="divide-y divide-border">{m.streaks.length ? m.streaks.map((u) => <Person key={u.id} u={u} right={`${u.streak} day${u.streak === 1 ? '' : 's'}`} />) : <li className="text-sm text-muted-foreground">Nobody has a streak yet.</li>}</ul></Panel>
        <Panel title="Might need a check-in" action={<Link to="/users" className="text-sm font-medium text-primary hover:underline">All users</Link>}>
          <ul className="divide-y divide-border">{m.attention.length ? m.attention.map((u) => <Person key={u.id} u={u} right={<span className="text-destructive">{u.score}/100</span>} sub={u.streak ? `${u.streak}-day streak` : 'No active streak'} />) : <li className="text-sm text-muted-foreground">Everyone is doing fine.</li>}</ul>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Newest members" action={<Link to="/users" className="text-sm font-medium text-primary hover:underline">Manage users</Link>}>
          <ul className="divide-y divide-border">{m.newest.length ? m.newest.map((u) => <Person key={u.id} u={u} right={<span className="text-xs font-normal text-muted-foreground">{toDate(u.createdAt) ? formatDate(toDate(u.createdAt)!) : ''}</span>} />) : <li className="text-sm text-muted-foreground">No members yet.</li>}</ul>
        </Panel>
        <Panel title="Latest in the community" action={<Link to="/community" className="text-sm font-medium text-primary hover:underline">Moderate</Link>}>
          <ul className="divide-y divide-border">
            {recent.length ? recent.map((r) => <li key={r.id} className="py-2.5"><p className="line-clamp-1 text-sm font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.author}{toDate(r.createdAt) ? ` · ${formatDate(toDate(r.createdAt)!)}` : ''}</p></li>) : <li className="text-sm text-muted-foreground">No discussions yet.</li>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
