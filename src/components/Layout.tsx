import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSite } from '../lib/site';
import { Crescent, Flourish } from './Art';
import { INSTAGRAM } from '../content';

const NAV = [
  { to: '/whats-inside', label: "What's inside" },
  { to: '/collections', label: 'Collections' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/our-story', label: 'Our story' },
  { to: '/faq', label: 'FAQ' },
];

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`group inline-flex items-baseline gap-2 no-underline ${className}`} aria-label="Deen Corner Mail — home">
      <Crescent className="h-[18px] w-[18px] translate-y-[2px] text-rose transition-transform duration-500 group-hover:-rotate-12" />
      <span className="whitespace-nowrap font-serif text-[clamp(18px,5.6vw,22px)] leading-none tracking-[-0.01em] text-navy sm:text-[24px]">
        Deen Corner <em className="text-rose-deep">Mail</em>
      </span>
    </Link>
  );
}

export function InstagramLink({ className = '', label }: { className?: string; label?: string }) {
  return (
    <a href={INSTAGRAM.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 no-underline ${className}`} aria-label={`Follow us on Instagram, ${INSTAGRAM.handle} (opens Instagram)`}>
      <svg viewBox="0 0 24 24" aria-hidden className="h-[1.15em] w-[1.15em] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" /></svg>
      <span>{label ?? INSTAGRAM.handle}</span>
    </a>
  );
}

export function PrimaryCta({ className = '', size = 'md' }: { className?: string; size?: 'md' | 'sm' }) {
  const small = size === 'sm' ? 'min-h-[42px] px-5 text-[14px]' : '';
  return <Link to="/join" className={`btn btn-primary ${small} ${className}`}>{size === 'sm' ? 'Join now' : 'Join the Mail Club'}</Link>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);
  return (
    <header className={`sticky top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${scrolled || open ? 'bg-ivory/90 shadow-[0_1px_0_rgba(38,52,76,.08)] backdrop-blur-md' : 'bg-transparent'}`}>
      <div className="container-page flex h-[64px] items-center justify-between gap-4 sm:h-[72px]">
        <Wordmark />
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `relative text-[14.5px] no-underline transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:bg-rose after:transition-all after:duration-300 ${isActive ? 'text-navy after:w-full' : 'text-navy/70 after:w-0 hover:text-navy hover:after:w-full'}`}>{n.label}</NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/account" className="hidden text-[14px] text-navy/70 no-underline hover:text-navy sm:inline">My account</Link>
          <PrimaryCta size="sm" className="hidden sm:inline-flex" />
          <button
            type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="mobile-menu"
            className="relative grid h-11 w-11 place-items-center rounded-full border border-navy/15 bg-ivory/70 lg:hidden"
          >
            <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
            <span className={`absolute h-px w-5 bg-navy transition-transform duration-300 ${open ? 'rotate-45' : '-translate-y-[4px]'}`} />
            <span className={`absolute h-px w-5 bg-navy transition-transform duration-300 ${open ? '-rotate-45' : 'translate-y-[4px]'}`} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu" key="m"
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}
            className="fixed inset-x-0 top-[64px] bottom-0 z-40 overflow-y-auto bg-ivory px-6 pb-10 pt-6 sm:top-[72px] lg:hidden"
          >
            <nav aria-label="Mobile" className="flex flex-col">
              {[{ to: '/', label: 'Home' }, ...NAV, { to: '/join', label: 'Join the Mail Club' }, { to: '/account', label: 'My account' }].map((n, i) => (
                <motion.div key={n.to} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }}>
                  <NavLink to={n.to} end className={({ isActive }) => `flex items-center justify-between border-b border-stone py-4 font-serif text-[26px] no-underline ${isActive ? 'text-rose-deep' : 'text-navy'}`}>
                    {n.label}<span aria-hidden className="font-sans text-base text-navy/30">→</span>
                  </NavLink>
                </motion.div>
              ))}
            </nav>
            <PrimaryCta className="mt-8 w-full" />
            <InstagramLink className="mt-5 w-full justify-center text-[15px] text-navy/75" />
            <p className="hand mt-8 text-center text-[20px]">a little letter, a lot of love</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function Footer() {
  const { config } = useSite();
  return (
    <footer className="relative mt-24 border-t border-stone bg-[#F3EDE4]">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-[15px] text-navy/70">A monthly Islamic mail club for Muslim sisters in Abuja. Made with intention. Delivered with love.</p>
          <p className="hand mt-5 text-[19px]">from one sister to another</p>
          <InstagramLink className="mt-5 text-[15px] text-navy/80 hover:text-rose-deep" label={`Follow us on Instagram · ${INSTAGRAM.handle}`} />
        </div>
        <FooterCol title="The Mail Club" links={[['/whats-inside', "What's inside"], ['/collections', 'Monthly collections'], ['/collections/dear-sister-begin-again', 'Collection 001'], ['/how-it-works', 'How it works']]} />
        <FooterCol title="About" links={[['/our-story', 'Our story'], ['/join', 'Join the Mail Club'], ['/faq', 'FAQ'], ['/account', 'My account']]} />
        <FooterCol title="Policies" links={[['/policies/privacy', 'Privacy'], ['/policies/terms', 'Terms'], ['/policies/delivery', 'Delivery'], ['/policies/refunds', 'Refunds & cancellation']]} />
      </div>
      <div className="container-page"><Flourish className="mx-auto h-3 w-40 text-olive/60" /></div>
      <div className="container-page flex flex-col gap-2 py-6 text-[13px] text-navy/55 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} Deen Corner Mail · Abuja, Nigeria</p>
        <p>A Deen Corner Co. creation · Deen Corner Publishing{config?.supportContact ? <> · {config.supportContact}</> : null}</p>
      </div>
    </footer>
  );
}
function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="eyebrow mb-4 !font-sans !text-[11px] !text-olive">{title}</h2>
      <ul className="space-y-2.5">
        {links.map(([to, l]) => <li key={to}><Link to={to} className="text-[15px] text-navy/75 no-underline hover:text-navy">{l}</Link></li>)}
      </ul>
    </div>
  );
}

function TopNotes() {
  const { config } = useSite();
  if (!config) return null;
  return (
    <>
      {config.testMode && config.salesOpen && (
        <div className="bg-[#FFF4D6] px-4 py-2 text-center text-[13px] text-[#6B4E00]">Test mode — payments are simulated by Paystack Test Mode. No real money will be taken.</div>
      )}
      {config.announcement && <div className="bg-navy px-4 py-2.5 text-center text-[13.5px] tracking-wide text-ivory/90">{config.announcement}</div>}
    </>
  );
}

export function Layout() {
  const loc = useLocation();
  const reduce = useReducedMotion();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [loc.pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-navy focus:px-4 focus:py-2 focus:text-ivory">Skip to content</a>
      <TopNotes />
      <Header />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main" key={loc.pathname} className="flex-1"
          initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.35, ease: [0.22, 0.8, 0.26, 1] }}
        >
          <Suspense fallback={<div className="container-page py-24"><div className="skeleton mx-auto h-10 w-2/3 max-w-md" /><div className="skeleton mx-auto mt-6 h-4 w-1/2 max-w-sm" /></div>}>
            <Outlet />
          </Suspense>
        </motion.main>
      </AnimatePresence>
      <Footer />
    </div>
  );
}

/** Scroll-triggered gentle reveal. */
export function Reveal({ children, delay = 0, className = '', y = 18 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -8% 0px' }} transition={{ duration: 0.8, delay, ease: [0.22, 0.8, 0.26, 1] }}>
      {children}
    </motion.div>
  );
}

/** Headline whose words drift up one after another. */
export function AnimatedHeading({ text, className = '', as: Tag = 'h1', accent }: { text: string; className?: string; as?: 'h1' | 'h2'; accent?: string }) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  return (
    <Tag className={className} aria-label={text}>
      {words.map((w, i) => {
        const isAccent = accent && accent.split(' ').includes(w.replace(/[.,]/g, ''));
        return (
          <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span
              className={`inline-block ${isAccent ? 'italic text-rose-deep' : ''}`}
              initial={reduce ? false : { y: '105%' }} animate={{ y: 0 }}
              transition={{ duration: 0.9, delay: 0.15 + i * 0.07, ease: [0.22, 0.8, 0.26, 1] }}
            >{w}</motion.span>{i < words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </Tag>
  );
}

export function SectionHeading({ eyebrow, title, intro, center = false }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; center?: boolean }) {
  return (
    <Reveal className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <h2 className="h-section">{title}</h2>
      {intro && <p className="lede mt-5">{intro}</p>}
    </Reveal>
  );
}
