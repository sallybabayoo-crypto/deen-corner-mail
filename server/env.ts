// Centralised, typed access to environment variables. Secrets are read ONLY on the server.
export const env = {
  get databaseUrl() { return process.env.DATABASE_URL || ''; },
  get paystackSecret() { return process.env.PAYSTACK_SECRET_KEY || ''; },
  /** whsec_… signing secret for the newer `Paystack-Signature` header (preferred). */
  get paystackWebhookSecret() { return process.env.PAYSTACK_WEBHOOK_SECRET || ''; },
  get paystackApiBase() { return (process.env.PAYSTACK_API_BASE || 'https://api.paystack.co').replace(/\/$/, ''); },
  /** Deploy-level kill switch. Checkout is refused unless this is exactly "true". */
  get paymentsEnabled() { return process.env.PAYMENTS_ENABLED === 'true'; },
  /** Live keys are refused unless this is exactly "true" — keeps the preview on test mode. */
  get allowLiveKeys() { return process.env.ALLOW_LIVE_PAYSTACK_KEYS === 'true'; },
  get siteUrl() { return (process.env.PUBLIC_SITE_URL || process.env.URL || 'http://localhost:5173').replace(/\/$/, ''); },
  get resendKey() { return process.env.RESEND_API_KEY || ''; },
  get emailFrom() { return process.env.EMAIL_FROM || ''; },
  get adminEmails() {
    return (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  },
  get sessionSecret() { return process.env.SESSION_SECRET || ''; },
  get isProductionContext() { return process.env.CONTEXT === 'production'; },
  /** Local preview only: return sign-in links in the API response instead of needing email. */
  get devLoginLinks() { return process.env.DEV_LOGIN_LINKS === 'true' && process.env.CONTEXT !== 'production' && !process.env.NETLIFY; },
};

export function paystackKeyMode(): 'test' | 'live' | 'missing' {
  const k = env.paystackSecret;
  if (!k) return 'missing';
  return k.startsWith('sk_live_') ? 'live' : 'test';
}
