import type { Db } from './db';
import { env, paystackKeyMode } from './env';

export type LaunchMode = 'pre_launch' | 'founding' | 'subscription_club';

export interface Settings {
  launch_mode: LaunchMode;
  waitlist_open: boolean;
  sales_open: boolean;
  recurring_enabled: boolean;
  featured_collection: number;
  announcement: string;
  dispatch_info: string;
  reservation_minutes: number;
  support_contact: string;
  paystack_plan_code: string;
  policies_approved: boolean;
}

const DEFAULTS: Settings = {
  launch_mode: 'pre_launch', waitlist_open: true, sales_open: false, recurring_enabled: false,
  featured_collection: 1, announcement: '', dispatch_info: '', reservation_minutes: 30,
  support_contact: '', paystack_plan_code: '', policies_approved: false,
};

export async function getSettings(db: Db): Promise<Settings> {
  const { rows } = await db.query<{ key: string; value: any }>('SELECT key, value FROM site_settings');
  const s: any = { ...DEFAULTS };
  for (const r of rows) if (r.key in DEFAULTS) s[r.key] = r.value;
  return s as Settings;
}

export const SETTING_VALIDATORS: Record<keyof Settings, (v: any) => boolean> = {
  launch_mode: v => ['pre_launch', 'founding', 'subscription_club'].includes(v),
  waitlist_open: v => typeof v === 'boolean',
  sales_open: v => typeof v === 'boolean',
  recurring_enabled: v => typeof v === 'boolean',
  featured_collection: v => Number.isInteger(v) && v > 0,
  announcement: v => typeof v === 'string' && v.length <= 280,
  dispatch_info: v => typeof v === 'string' && v.length <= 400,
  reservation_minutes: v => Number.isInteger(v) && v >= 10 && v <= 120,
  support_contact: v => typeof v === 'string' && v.length <= 200,
  paystack_plan_code: v => typeof v === 'string' && (v === '' || /^PLN_[a-z0-9]+$/i.test(v)),
  policies_approved: v => typeof v === 'boolean',
};

/**
 * What can actually be bought right now. Sales need ALL of:
 *  - launch mode ≥ founding, sales_open toggled on in admin
 *  - PAYMENTS_ENABLED=true in Netlify (deploy-level approval)
 *  - a Paystack secret key (test key, or live key with ALLOW_LIVE_PAYSTACK_KEYS=true)
 * Recurring additionally needs mode = subscription_club and recurring_enabled. The Paystack
 * plan is created automatically on first use if no plan code is set (see ensurePlanCode).
 */
export function commerceState(s: Settings) {
  const keyMode = paystackKeyMode();
  const keyUsable = keyMode === 'test' || (keyMode === 'live' && env.allowLiveKeys);
  const checkoutReady = env.paymentsEnabled && keyUsable;
  const oneTime = s.launch_mode !== 'pre_launch' && s.sales_open && checkoutReady;
  const recurring = oneTime && s.launch_mode === 'subscription_club' && s.recurring_enabled;
  return { oneTime, recurring, keyMode, paymentsEnabledEnv: env.paymentsEnabled, testMode: keyMode !== 'live' };
}
