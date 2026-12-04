import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Link } from 'react-router-dom';
import { api } from '../lib/api';
import { SignIn } from '../pages/Account';
import { Crescent } from '../components/Art';
import { Overview } from './Overview';
import { Orders, OrderDetail } from './Orders';
import { Customers, CustomerDetail } from './Customers';
import { WaitlistAdmin } from './WaitlistAdmin';
import { CollectionsAdmin } from './CollectionsAdmin';
import { SettingsAdmin } from './SettingsAdmin';
import { SystemAdmin } from './SystemAdmin';

export interface AdminUser { email: string; role: 'owner' | 'staff' }

const NAV = [
  ['', 'Overview'], ['orders', 'Orders'], ['customers', 'Customers'], ['waitlist', 'Waitlist'],
  ['collections', 'Collections & stock'], ['settings', 'Website controls'], ['system', 'Emails & payments log'],
] as const;

export default function Admin() {
  const [me, setMe] = useState<AdminUser | null | undefined>(undefined);
  useEffect(() => {
    document.title = 'Admin | Deen Corner Mail';
    let m = document.querySelector('meta[name=robots]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'robots'); document.head.appendChild(m); }
    m.setAttribute('content', 'noindex, nofollow');
    api<{ admin: AdminUser | null }>('/api/auth/me').then(r => setMe(r.admin)).catch(() => setMe(null));
  }, []);
  if (me === undefined) return <div className="grid min-h-screen place-items-center text-navy/60">Loading…</div>;
  if (!me) return <div className="min-h-screen bg-ivory"><div className="container-page pt-8"><Link to="/" className="text-[14px] text-navy/60">← Back to website</Link></div><SignIn purpose="admin" /></div>;

  async function signOut() { await api('/api/auth/signout', { body: { kind: 'admin' } }); location.href = '/admin'; }
  return (
    <div className="min-h-screen bg-[#F6F2EC] text-ink">
      <header className="sticky top-0 z-30 border-b border-stone bg-ivory/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
          <Link to="/admin" className="flex items-center gap-2 whitespace-nowrap font-serif text-[18px] text-navy no-underline sm:text-[20px]"><Crescent className="h-4 w-4 shrink-0 text-rose" /><span className="hidden min-[400px]:inline">Deen Corner Mail</span><span className="min-[400px]:hidden">DCM</span> <span className="rounded-full bg-navy px-2 py-0.5 font-sans text-[10.5px] uppercase tracking-widest text-ivory">Admin</span></Link>
          <div className="flex items-center gap-3 text-[13px] text-navy/60"><span className="hidden sm:inline">{me.email} · {me.role}</span><a href="/" target="_blank" className="hidden sm:inline">View site ↗</a><button onClick={signOut} className="whitespace-nowrap rounded-full border border-stone px-3 py-1.5 text-navy">Sign out</button></div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden [scrollbar-width:none]" aria-label="Admin sections">
          {NAV.map(([to, l]) => <NavLink key={to} to={`/admin/${to}`} end={to === ''} className={({ isActive }) => `shrink-0 rounded-full px-3.5 py-2 text-[13.5px] no-underline ${isActive ? 'bg-navy text-ivory' : 'text-navy/70'}`}>{l}</NavLink>)}
        </nav>
      </header>
      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-60 shrink-0 border-r border-stone bg-ivory/60 p-4 lg:block">
          <nav className="space-y-1" aria-label="Admin sections">
            {NAV.map(([to, l]) => <NavLink key={to} to={`/admin/${to}`} end={to === ''} className={({ isActive }) => `block rounded-xl px-3 py-2.5 text-[14.5px] no-underline ${isActive ? 'bg-navy text-ivory' : 'text-navy/75 hover:bg-stone/60'}`}>{l}</NavLink>)}
          </nav>
          <p className="mt-6 px-3 text-[12px] leading-relaxed text-navy/45">Everything here is private. Changes take effect on the website immediately.</p>
        </aside>
        <main className="min-w-0 flex-1 p-4 pb-16 lg:p-8">
          <Routes>
            <Route index element={<Overview me={me} />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="customers" element={<Customers />} />
            <Route path="customers/:id" element={<CustomerDetail />} />
            <Route path="waitlist" element={<WaitlistAdmin me={me} />} />
            <Route path="collections" element={<CollectionsAdmin me={me} />} />
            <Route path="settings" element={<SettingsAdmin me={me} />} />
            <Route path="system" element={<SystemAdmin me={me} />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
