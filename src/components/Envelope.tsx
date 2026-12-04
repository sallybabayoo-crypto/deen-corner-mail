import { motion, useReducedMotion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';

/** Shade a hex colour: amt < 0 darkens, > 0 lightens. */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

export function WaxSeal({ size = 44, color = '#B67F93', style }: { size?: number; color?: string; style?: CSSProperties }) {
  const id = `wax-${color.slice(1)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={style} aria-hidden>
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor={shade(color, 0.28)} />
          <stop offset=".65" stopColor={color} />
          <stop offset="1" stopColor={shade(color, -0.28)} />
        </radialGradient>
      </defs>
      <path d="M24 2.5c3 0 4.2 2.2 6.8 2.9 2.7.7 5-.6 7.1 1.3 2 1.9 1 4.4 1.9 6.9.9 2.6 3.4 3.8 3.4 6.6s-2.2 4.2-2.8 6.8c-.6 2.7.7 5.1-1.2 7.1-2 2-4.4 1-7 1.9-2.6 1-3.7 3.5-6.6 3.5-3 0-4.1-2.4-6.8-3.2-2.6-.8-5 .6-7.1-1.4-2-2-.9-4.4-1.8-7S2.5 26.9 2.5 24s2.3-4.1 3-6.7c.8-2.7-.5-5.1 1.5-7.1 2-2 4.4-.8 7-1.7C16.7 7.5 21 2.5 24 2.5z" fill={`url(#${id})`} />
      <circle cx="24" cy="24" r="12.5" fill="none" stroke={shade(color, -0.22)} strokeOpacity=".55" />
      <path d="M27.4 17.6a7.2 7.2 0 1 0 0 12.8 8.6 8.6 0 1 1 0-12.8z" fill={shade(color, 0.42)} opacity=".9" />
      <path d="m31 19.4.7 1.6 1.7.2-1.3 1.1.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.1 1.7-.2z" fill={shade(color, 0.42)} opacity=".9" />
    </svg>
  );
}

interface EnvelopeProps {
  color: string;
  open?: boolean;
  width?: number | string;
  label?: ReactNode;
  letter?: ReactNode;
  seal?: boolean;
  className?: string;
  stamp?: ReactNode;
  /** Reserve space above for the opened flap + rising letter, so nothing overlaps content above. */
  headroom?: boolean;
}

/**
 * Signature Deen Corner Mail envelope. CSS shapes (no images): crisp at any size,
 * recolours per edition, animates only transform/opacity.
 */
export function Envelope(props: EnvelopeProps) {
  if (props.headroom) {
    const { headroom, width = 320, className = '', ...rest } = props;
    return (
      <div className={className} style={{ width }}>
        <div aria-hidden style={{ aspectRatio: '1 / 0.4' }} />
        <Envelope {...rest} width="100%" />
      </div>
    );
  }
  return <EnvelopeBody {...props} />;
}

function EnvelopeBody({ color, open = false, width = 320, label, letter, seal = true, className = '', stamp }: EnvelopeProps) {
  const reduce = useReducedMotion();
  const dur = reduce ? 0 : 0.7;
  const back = shade(color, -0.1), front = shade(color, 0.08), flap = shade(color, -0.02), edge = shade(color, -0.22);
  return (
    <div className={`relative select-none ${className}`} style={{ width, aspectRatio: '1.48', perspective: 1200 }}>
      <div className="absolute inset-0 rounded-[6px]" style={{ background: back, boxShadow: 'var(--shadow-lift)' }} />
      <motion.div
        className="absolute left-[6%] right-[6%] top-[6%] bottom-[8%] rounded-[4px] bg-[#FFFDF8] px-[7%] pt-[6%] text-navy"
        style={{ boxShadow: '0 1px 0 rgba(0,0,0,.04), 0 8px 18px -10px rgba(38,52,76,.35)', zIndex: 2 }}
        initial={false}
        animate={{ y: open ? '-46%' : '0%' }}
        transition={{ duration: dur, delay: open && !reduce ? 0.38 : 0, ease: [0.22, 0.8, 0.26, 1] }}
      >
        {letter}
      </motion.div>
      <div
        className="absolute inset-0 rounded-[6px]"
        style={{ zIndex: 3, background: `linear-gradient(160deg, ${front}, ${shade(color, 0.02)})`, clipPath: 'polygon(0 0, 50% 54%, 100% 0, 100% 100%, 0 100%)' }}
      >
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 148 100" preserveAspectRatio="none" aria-hidden>
          <path d="M0 100 50 50M148 100 98 50" stroke={edge} strokeOpacity=".22" strokeWidth=".6" fill="none" />
        </svg>
        {label && <div className="absolute bottom-[11%] left-[9%] right-[30%] text-navy/80">{label}</div>}
        {stamp && <div className="absolute bottom-[10%] right-[7%]">{stamp}</div>}
      </div>
      <motion.div
        className="absolute inset-x-0 top-0"
        style={{ height: '58%', transformOrigin: 'top center', transformStyle: 'preserve-3d', zIndex: open ? 1 : 4 }}
        initial={false}
        animate={{ rotateX: open ? 178 : 0 }}
        transition={{ duration: dur, ease: [0.22, 0.8, 0.26, 1] }}
      >
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${flap}, ${shade(color, -0.06)})`, clipPath: 'polygon(0 0, 100% 0, 50% 100%)', backfaceVisibility: 'hidden' }} />
        <div className="absolute inset-0" style={{ background: shade(color, -0.14), clipPath: 'polygon(0 0, 100% 0, 50% 100%)', transform: 'rotateX(180deg)', backfaceVisibility: 'hidden' }} />
        {seal && (
          <motion.div className="absolute left-1/2 top-full" style={{ x: '-50%', y: '-50%' }} initial={false} animate={{ opacity: open ? 0 : 1, scale: open ? 0.6 : 1 }} transition={{ duration: reduce ? 0 : 0.25 }}>
            <WaxSeal size={typeof width === 'number' ? Math.max(28, width * 0.15) : 46} />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

export function Address({ to = 'Dear Sister', line = 'with love, from Deen Corner Mail' }: { to?: string; line?: string }) {
  return (
    <div className="leading-tight">
      <div className="hand text-[clamp(13px,3.6vw,19px)] text-navy/85">{to}</div>
      <div className="mt-1 h-px w-3/4 bg-navy/20" />
      <div className="mt-1.5 font-serif text-[clamp(9px,2.2vw,11.5px)] italic text-navy/55">{line}</div>
    </div>
  );
}

export function Stamp({ color = '#E9C3CB', label = 'ABJ', size = 46 }: { color?: string; label?: string; size?: number }) {
  return (
    <div className="stamp-edge grid place-items-center bg-[#FFFDF8] p-[3px]" style={{ width: size, height: size * 1.18, boxShadow: '0 2px 6px -3px rgba(38,52,76,.4)' }}>
      <div className="grid h-full w-full place-items-center border border-navy/15" style={{ background: shade(color, 0.3) }}>
        <svg viewBox="0 0 24 24" width={size * 0.42} height={size * 0.42} aria-hidden><path d="M14.5 5a7 7 0 1 0 0 14 8.5 8.5 0 1 1 0-14z" fill="none" stroke="#26344C" strokeOpacity=".7" strokeWidth="1.2" /></svg>
        <span className="-mt-1 font-sans text-[8px] tracking-[0.2em] text-navy/60">{label}</span>
      </div>
    </div>
  );
}
