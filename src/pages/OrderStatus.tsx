import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, fmtDate, naira, pad3 } from '../lib/api';
import { useFeaturedColour, useMeta, useSite } from '../lib/site';
import { Envelope, WaxSeal } from '../components/Envelope';
import { Flourish, Sparkle } from '../components/Art';

interface Order { orderNumber: string; reference: string; status: string; purchaseType: string; amountKobo: number; collectionTitle: string; collectionNumber: number; collectionSlug: string; shipZone: string; firstName: string; paidAt: string | null; confirmationEmailSent?: boolean }
const PAID = ['paid', 'preparing', 'packed', 'ready_for_dispatch', 'dispatched', 'delivered'];
const LABEL: Record<string, string> = { paid: 'Paid — confirmed', preparing: 'Being prepared', packed: 'Packed', ready_for_dispatch: 'Ready for dispatch', dispatched: 'On its way', delivered: 'Delivered' };

export default function OrderStatus() {
  useMeta('Your order');
  const { reference = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const { config } = useSite();
  const colour = useFeaturedColour();
  const [order, setOrder] = useState<Order | null>(null);
  const [verification, setVerification] = useState('');
  const [err, setErr] = useState('');
  const [checking, setChecking] = useState(false);
  const tries = useRef(0);

  const load = useCallback(async () => {
    setChecking(true);
    try {
      const r = await api<{ order: Order; verification: string }>(`/api/orders/${encodeURIComponent(reference)}${token ? `?t=${encodeURIComponent(token)}` : ''}`);
      setOrder(r.order); setVerification(r.verification); setErr('');
      return r.order.status;
    } catch (e: any) { setErr(e.message); return null; } finally { setChecking(false); }
  }, [reference, token]);

  useEffect(() => {
    let timer: any;
    const tick = async () => {
      const s = await load();
      tries.current++;
      if (s === 'pending_payment' && tries.current < 8) timer = setTimeout(tick, Math.min(2000 * tries.current, 8000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => { if (order && PAID.includes(order.status)) sessionStorage.removeItem('dcm-checkout'); }, [order]);

  if (err && !order) return (
    <section className="container-page max-w-xl py-20 text-center">
      <h1 className="text-[38px]">We couldn't open this order</h1>
      <p className="lede mt-4">{err}</p>
      <p className="mt-3 text-[14.5px] text-navy/60">If you've paid, please don't pay again — your payment is safe and will be matched to your order. Sign in with your email to see your orders.</p>
      <Link to="/account" className="btn btn-primary mt-8">Sign in to My Account</Link>
    </section>
  );
  if (!order) return <section className="container-page max-w-xl py-24 text-center"><div className="mx-auto w-44"><Envelope color={colour} width="100%" /></div><p className="lede mt-10">Confirming your payment with Paystack…</p></section>;

  const paid = PAID.includes(order.status);
  return (
    <section className="container-page max-w-2xl py-12 text-center sm:py-16">
      <div className="mx-auto w-56"><Envelope headroom color={colour} width="100%" open={paid} letter={<p className="hand pt-1 text-center text-[15px]">thank you, {order.firstName}</p>} /></div>
      {paid ? (
        <>
          <p className="eyebrow mt-10">Order {order.orderNumber}</p>
          <h1 className="mt-3 text-[clamp(2.3rem,7vw,3.4rem)]">Alhamdulillah — your letter is <em className="text-rose-deep">confirmed</em>.</h1>
          <p className="lede mx-auto mt-4 max-w-lg">Jazakillahu khayran, {order.firstName}. We've received and verified your payment. {order.confirmationEmailSent ? 'A confirmation has been sent to your email.' : 'Please keep this page or your order number safe — it is your receipt.'}</p>
          <div className="card-paper mx-auto mt-8 max-w-md p-6 text-left">
            <dl className="space-y-2.5 text-[15px]">
              <Row k="Order number" v={order.orderNumber} />
              <Row k="Edition" v={`Collection ${pad3(order.collectionNumber)} — ${order.collectionTitle}`} />
              <Row k="Amount paid" v={naira(order.amountKobo)} />
              <Row k="Delivering to" v={`${order.shipZone}, Abuja`} />
              <Row k="Status" v={LABEL[order.status] ?? order.status} />
              {order.paidAt && <Row k="Paid on" v={fmtDate(order.paidAt)} />}
              <Row k="Dispatch" v={config?.dispatchInfo || "We'll email you when it's dispatched"} />
              {order.purchaseType === 'subscription' && <Row k="Billing" v="Monthly — cancel anytime in My Account" />}
            </dl>
          </div>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/account" className="btn btn-primary">Track my mail</Link><Link to="/" className="btn btn-ghost">Back home</Link></div>
          {config?.supportContact && <p className="mt-6 text-[14px] text-navy/60">Questions? {config.supportContact}</p>}
        </>
      ) : order.status === 'pending_payment' ? (
        <>
          <h1 className="mt-10 text-[clamp(2.1rem,6vw,3rem)]">We're still confirming your payment</h1>
          <p className="lede mx-auto mt-4 max-w-lg">This can take a little while, especially for bank transfers or on a slow connection. <strong>Please don't pay again.</strong> We'll email you the moment it's confirmed.</p>
          {verification === 'unavailable' && <p className="mt-3 text-[14px] text-navy/60">We couldn't reach the payment provider just now — your payment (if made) is safe.</p>}
          <button className="btn btn-primary mt-8" onClick={() => { tries.current = 0; load(); }} disabled={checking}>{checking ? 'Checking…' : 'Check again'}</button>
          <p className="mt-4 text-[13.5px] text-navy/55">Reference: {order.reference}</p>
        </>
      ) : order.status === 'needs_review' ? (
        <>
          <h1 className="mt-10 text-[clamp(2.1rem,6vw,3rem)]">We've received your payment</h1>
          <p className="lede mx-auto mt-4 max-w-lg">There's something we need to check by hand before confirming your order (for example, the last packages were claimed while you were paying). We'll contact you personally — you'll receive either your package or a full refund.</p>
          <p className="mt-4 text-[14px] text-navy/60">Order {order.orderNumber} · please keep this for reference.</p>
        </>
      ) : (
        <>
          <h1 className="mt-10 text-[clamp(2.1rem,6vw,3rem)]">{order.status === 'expired' ? 'This checkout has expired' : "Your payment didn't go through"}</h1>
          <p className="lede mx-auto mt-4 max-w-lg">No order was placed{order.status === 'payment_failed' ? ' and no money was taken for this attempt' : ''}. You're welcome to try again.</p>
          <Link to={`/checkout/${order.collectionSlug}`} className="btn btn-primary mt-8">Try again</Link>
        </>
      )}
      <Flourish className="mx-auto mt-14 h-3 w-40 text-rose/60" />
      <p className="hand mt-4 flex items-center justify-center gap-2 text-[20px]"><Sparkle className="h-4 w-4" />a little letter, a lot of love<WaxSeal size={18} /></p>
    </section>
  );
}
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-6"><dt className="text-navy/60">{k}</dt><dd className="text-right text-navy">{v}</dd></div>;
