import type { CSSProperties, ReactNode } from 'react';

// Delicate line illustrations (inline SVG — no image requests). Stroke follows currentColor.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
type P = { className?: string; style?: CSSProperties };

export function Sprig({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 60 90" className={className} style={style} aria-hidden {...base}>
      <path d="M30 88C29 62 31 36 38 6" />
      <path d="M31 70c-8-2-14-8-15-15 8 1 13 6 15 15zM31 70c6-4 13-5 18-2-4 5-11 6-18 2zM32 50c-7-3-11-9-11-16 7 2 11 8 11 16zM33 48c5-5 11-7 17-5-3 5-10 7-17 5zM35 30c-5-4-7-9-6-15 5 3 7 9 6 15zM36 28c4-4 9-5 13-4-2 4-7 6-13 4z" />
    </svg>
  );
}
export function Crescent({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden {...base}>
      <path d="M24.5 8.5a12 12 0 1 0 0 23 14.5 14.5 0 1 1 0-23z" />
      <path d="m30 12 .9 2.1 2.2.3-1.7 1.4.5 2.2-1.9-1.1-1.9 1.1.5-2.2-1.7-1.4 2.2-.3z" />
    </svg>
  );
}
export function Sparkle({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden {...base}>
      <path d="M12 2c.6 5 2 6.4 7 7-5 .6-6.4 2-7 7-.6-5-2-6.4-7-7 5-.6 6.4-2 7-7z" />
    </svg>
  );
}
export function Arch({ className = '', style }: P) {
  return (
    <svg viewBox="0 0 80 100" className={className} style={style} aria-hidden {...base}>
      <path d="M6 98V44C6 24 22 14 40 4c18 10 34 20 34 40v54" />
      <path d="M14 98V46c0-15 12-23 26-31 14 8 26 16 26 31v52" strokeOpacity=".5" />
      <path d="M43 30a6 6 0 1 0 0 9 7 7 0 1 1 0-9z" />
    </svg>
  );
}
export function Flourish({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 14" className={className} aria-hidden {...base}>
      <path d="M2 7h82M116 7h82" strokeOpacity=".5" />
      <path d="m100 1 6 6-6 6-6-6z" />
      <circle cx="88" cy="7" r="1.2" fill="currentColor" /><circle cx="112" cy="7" r="1.2" fill="currentColor" />
    </svg>
  );
}
export function Ribbon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden {...base}>
      <path d="M32 20c-8-10-22-14-24-6s12 10 24 6zM32 20c8-10 22-14 24-6s-12 10-24 6z" />
      <path d="M30 22 20 38M34 22l10 16" /><circle cx="32" cy="20" r="2.4" />
    </svg>
  );
}
export function PaperCard({ className = '', style, children, tint = '#FFFDF8' }: P & { children?: ReactNode; tint?: string }) {
  return (
    <div className={`rounded-[4px] ${className}`} style={{ background: tint, boxShadow: '0 1px 0 rgba(0,0,0,.03), 0 10px 22px -12px rgba(38,52,76,.35)', ...style }}>
      {children}
    </div>
  );
}
/** Little icons for the "what's inside" list. */
export function ItemIcon({ kind, className = '' }: { kind: string; className?: string }) {
  const k = kind.toLowerCase();
  const d =
    k.includes('letter') ? 'M4 6h16v12H4zM4 6l8 6 8-6' :
    k.includes('qur') || k.includes('reminder') ? 'M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5zM12 6v14.5' :
    k.includes('bookmark') ? 'M7 3h10v18l-5-4-5 4z' :
    k.includes('reflection') || k.includes('sheet') ? 'M6 3h9l3 3v15H6zM9 10h6M9 14h6M9 18h4' :
    k.includes('istighfar') || k.includes('challenge') || k.includes('days') ? 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M12 14h2M16 14h0M8 17h2' :
    k.includes('welcome') || k.includes('card') ? 'M3 7h18v12H3zM7 11h6M7 14h9' :
    'M12 3l2.2 5.3L20 9l-4.4 3.8L17 18.5 12 15.6 7 18.5l1.4-5.7L4 9l5.8-.7z';
  return <svg viewBox="0 0 24 24" className={className} aria-hidden {...base} strokeWidth={1.25}><path d={d} /></svg>;
}
