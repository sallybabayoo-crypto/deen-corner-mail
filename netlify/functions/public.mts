import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, json } from '../../server/http';
import { commerceState, getSettings } from '../../server/settings';

import { expireReservations, stockFor } from '../../server/orders';

// Future editions show a few of the colours we love, in no particular order: never a promise of
// which month gets which colour. The real colour appears once that edition's theme is filled in (Admin).
const FUTURE_PALETTE = ['#C7D3BF', '#D5CBE3', '#C6D8E8', '#E9C3CB', '#F2CDB5', '#BFD9D2'];

// Public, read-only data for the website. Never exposes stock limits or counts — only a simple availability label.
async function availabilityLabel(db: any, col: any) {
  if (col.status !== 'available') return col.status;
  const s = await stockFor(db, col.id);
  if (s.available > 0) return 'available';
  return s.reserved > 0 ? 'all_reserved' : 'sold_out';
}
const publicCollection = (c: any, availability: string, futureIndex = 0) => ({
  number: c.number, slug: c.slug, title: c.title, theme: c.theme,
  // A future edition's colour stays a surprise until its theme is revealed (set in Admin).
  colourName: c.theme ? c.colour_name : '', colourHex: c.theme ? c.colour_hex : FUTURE_PALETTE[futureIndex % FUTURE_PALETTE.length],
  description: c.description, contents: c.contents, images: c.images, priceKobo: c.price_kobo,
  status: c.status, availability, dispatchWindow: c.dispatch_window, productionNote: c.production_note,
});

export default handler(async (req, url) => {
  if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed');
  const db = await getDb();
  const p = url.pathname.replace(/\/$/, '');

  if (p === '/api/config') {
    const s = await getSettings(db);
    const c = commerceState(s);
    return json(200, {
      launchMode: s.launch_mode, waitlistOpen: s.waitlist_open, salesOpen: c.oneTime, recurringOpen: c.recurring,
      testMode: c.testMode, featuredCollection: s.featured_collection, announcement: s.announcement,
      dispatchInfo: s.dispatch_info, supportContact: s.support_contact, policiesApproved: s.policies_approved,
      reservationMinutes: s.reservation_minutes,
    });
  }
  if (p === '/api/zones') {
    const { rows } = await db.query<any>('SELECT id, name, delivery_included, extra_fee_kobo FROM delivery_zones WHERE active ORDER BY sort_order, name');
    return json(200, { zones: rows.map(z => ({ id: z.id, name: z.name, deliveryIncluded: z.delivery_included, extraFeeKobo: z.extra_fee_kobo })) });
  }
  if (p === '/api/collections') {
    await expireReservations(db);
    const { rows } = await db.query<any>(`SELECT * FROM collections WHERE status <> 'draft' AND status <> 'archived' ORDER BY number`);
    const out: any[] = [];
    let future = 0;
    for (const c of rows) out.push(publicCollection(c, await availabilityLabel(db, c), c.theme ? 0 : future++));
    return json(200, { collections: out });
  }
  const m = p.match(/^\/api\/collections\/([a-z0-9-]{1,80})$/);
  if (m) {
    await expireReservations(db);
    const { rows } = await db.query<any>(`SELECT * FROM collections WHERE slug=$1 AND status <> 'draft'`, [m[1]]);
    if (!rows[0]) throw new HttpError(404, 'We could not find that collection.');
    return json(200, { collection: publicCollection(rows[0], await availabilityLabel(db, rows[0])) });
  }
  throw new HttpError(404, 'Not found');
});

export const config: Config = { path: ['/api/config', '/api/zones', '/api/collections', '/api/collections/:slug'] };
