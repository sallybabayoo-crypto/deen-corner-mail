import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useMeta } from '../lib/site';

export default function AuthCallback() {
  useMeta('Signing you in');
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [err, setErr] = useState('');
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return; done.current = true; // links are single-use: never redeem twice (StrictMode)
    const token = params.get('token') || '';
    api<{ purpose: string }>('/api/auth/verify', { body: { token } })
      .then(r => nav(r.purpose === 'admin' ? '/admin' : '/account', { replace: true }))
      .catch(e => setErr(e.message));
  }, [params, nav]);
  return (
    <section className="container-page max-w-md py-24 text-center">
      {err ? <><h1 className="text-[36px]">That link didn't work</h1><p className="lede mt-4">{err}</p><Link to={params.get('for') === 'admin' ? '/admin' : '/account'} className="btn btn-primary mt-8">Request a new link</Link></> : <p className="lede">Signing you in…</p>}
    </section>
  );
}
