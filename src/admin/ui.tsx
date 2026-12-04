import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(''); } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-[32px] sm:text-[38px]">{title}</h1>{sub && <p className="mt-1 text-[14.5px] text-navy/60">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function Panel({ title, children, className = '', actions }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-stone bg-white p-4 sm:p-6 ${className}`}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="font-serif text-[23px]">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'warn' | 'ok' }) {
  return (
    <div className={`rounded-2xl border bg-white p-4 sm:p-5 ${tone === 'warn' ? 'border-[#E3B341]' : 'border-stone'}`}>
      <p className="text-[12px] uppercase tracking-[0.14em] text-navy/55">{label}</p>
      <p className="mt-2 font-serif text-[32px] leading-none text-navy sm:text-[38px]">{value}</p>
      {hint && <p className="mt-2 text-[12.5px] text-navy/55">{hint}</p>}
    </div>
  );
}
export const ErrorNote = ({ error, retry }: { error: string; retry?: () => void }) =>
  error ? <div role="alert" className="mb-4 rounded-xl border border-[#E7B8C3] bg-[#FBEFF2] px-4 py-3 text-[14px] text-[#8A3550]">{error}{retry && <button onClick={retry} className="ml-3 underline">Retry</button>}</div> : null;
export const Notice = ({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'ok' }) => (
  <div className={`rounded-xl px-4 py-3 text-[14px] ${tone === 'warn' ? 'border border-[#E3B341] bg-[#FFF4D6] text-[#6B4E00]' : tone === 'ok' ? 'bg-olive/15 text-olive-deep' : 'bg-paper text-navy/80'}`}>{children}</div>
);
export const Skeleton = () => <div className="space-y-3"><div className="skeleton h-24" /><div className="skeleton h-64" /></div>;

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Pending payment', payment_failed: 'Payment failed', expired: 'Expired', needs_review: 'Needs review',
  paid: 'Paid', preparing: 'Preparing', packed: 'Packed', ready_for_dispatch: 'Ready for dispatch', dispatched: 'Dispatched',
  delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};
const TONE: Record<string, string> = {
  pending_payment: 'bg-[#FFF4D6] text-[#6B4E00]', payment_failed: 'bg-stone text-navy/60', expired: 'bg-stone text-navy/50',
  needs_review: 'bg-[#FBEFF2] text-[#8A3550] ring-1 ring-[#E7B8C3]', paid: 'bg-olive/15 text-olive-deep', preparing: 'bg-olive/15 text-olive-deep',
  packed: 'bg-[#E7EFF6] text-navy', ready_for_dispatch: 'bg-[#E7EFF6] text-navy', dispatched: 'bg-[#DCE6F2] text-navy',
  delivered: 'bg-navy text-ivory', cancelled: 'bg-stone text-navy/60', refunded: 'bg-stone text-navy/60',
};
export const StatusPill = ({ s }: { s: string }) => <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${TONE[s] ?? 'bg-stone'}`}>{STATUS_LABEL[s] ?? s}</span>;

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: ReactNode; disabled?: boolean }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <span><span className="block font-medium text-navy">{label}</span>{hint && <span className="mt-0.5 block text-[13px] text-navy/60">{hint}</span>}</span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-stone transition-colors peer-checked:bg-olive peer-focus-visible:ring-2 peer-focus-visible:ring-rose" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
export const inputCls = 'w-full rounded-xl border border-stone bg-white px-3 py-2.5 text-[15px] focus:border-rose focus:outline-none';
export const btn = 'inline-flex min-h-[42px] items-center justify-center rounded-full px-4 text-[14px] font-medium transition-colors disabled:opacity-50';
export const btnPrimary = `${btn} bg-navy text-ivory hover:bg-navy-soft`;
export const btnGhost = `${btn} border border-stone bg-white text-navy hover:border-navy/30`;
