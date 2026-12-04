import type { Config } from '@netlify/functions';
import { getDb, type Db } from '../../server/db';
import { handler, HttpError, isEmail, json, readJson, str } from '../../server/http';
import { requireAdmin } from '../../server/auth';
import { COMMITTED, ALL_STATUSES, FULFILMENT_FLOW, expireReservations, logEvent, stockFor } from '../../server/orders';
import { commerceState, getSettings, SETTING_VALIDATORS, type Settings } from '../../server/settings';
import { sendEmail, templates } from '../../server/email';
import { toCsv } from '../../server/csv';
import { importWaitlistCsv } from '../../server/waitlist-import';
import { processStoredEvent } from '../../server/webhooks';
import { env } from '../../server/env';

const COMMITTED_SQL = `('${COMMITTED.join("','")}')`;

/** Which status changes an admin may make. Payment states are only ever set by verified payments. */
function allowedNext(from: string): string[] {
  const i = FULFILMENT_FLOW.indexOf(from as any);
  if (i >= 0) return [...FULFILMENT_FLOW.slice(i + 1), ...(i > 0 ? [FULFILMENT_FLOW[i - 1]] : []), 'cancelled', 'refunded'];
  if (from === 'needs_review') return ['paid', 'cancelled', 'refunded'];
  if (from === 'cancelled') return ['refunded'];
  return [];
}

async function overview(db: Db) {
  await expireReservations(db);
  const s = await getSettings(db);
  const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows[0];
  const [customers, waitlist, paid, pending, review, revenue, upcoming, addrReq, failedHooks] = await Promise.all([
    q(`SELECT count(*)::int n FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id=c.id AND o.status IN ${COMMITTED_SQL})`),
    q(`SELECT count(*)::int n, count(*) FILTER (WHERE invited_at IS NULL)::int uninvited FROM waitlist`),
    q(`SELECT count(*)::int n FROM orders WHERE status IN ${COMMITTED_SQL}`),
    q(`SELECT count(*)::int n FROM orders WHERE status='pending_payment'`),
    q(`SELECT count(*)::int n FROM orders WHERE status='needs_review'`),
    q(`SELECT COALESCE(sum(p.amount_kobo),0)::bigint kobo FROM payments p JOIN orders o ON o.id=p.order_id
        WHERE p.status='success' AND o.status NOT IN ('refunded')`),
    q(`SELECT count(*)::int n FROM orders WHERE status IN ('paid','preparing','packed','ready_for_dispatch')`),
    q(`SELECT count(*)::int n FROM address_change_requests WHERE status='open'`),
    q(`SELECT count(*)::int n FROM webhook_events WHERE status='failed'`),
  ]);
  const { rows: cols } = await db.query<any>('SELECT * FROM collections WHERE number=$1', [s.featured_collection]);
  const featured = cols[0] ? { id: cols[0].id, colourHex: cols[0].colour_hex, title: cols[0].title, number: cols[0].number, status: cols[0].status, stock: await stockFor(db, cols[0].id) } : null;
  return {
    customers: customers.n, waitlist: waitlist.n, waitlistUninvited: waitlist.uninvited, paidOrders: paid.n, pendingOrders: pending.n,
    needsReview: review.n, revenueKobo: Number(revenue.kobo), upcomingDispatches: upcoming.n, openAddressRequests: addrReq.n,
    failedWebhooks: failedHooks.n, featured, commerce: commerceState(s), launchMode: s.launch_mode,
  };
}

async function inventory(db: Db) {
  const { rows } = await db.query<any>(
    `SELECT c.id, c.number, c.title, c.colour_hex, c.status, c.stock_limit,
       count(*) FILTER (WHERE o.status='pending_payment' AND o.reservation_expires_at > now())::int AS reserved,
       count(*) FILTER (WHERE o.status IN ${COMMITTED_SQL})::int AS paid,
       count(*) FILTER (WHERE o.status IN ('packed','ready_for_dispatch','dispatched','delivered'))::int AS packed,
       count(*) FILTER (WHERE o.status IN ('dispatched','delivered'))::int AS dispatched,
       count(*) FILTER (WHERE o.status='delivered')::int AS delivered,
       count(*) FILTER (WHERE o.status='needs_review')::int AS needs_review
     FROM collections c LEFT JOIN order_items oi ON oi.collection_id=c.id LEFT JOIN orders o ON o.id=oi.order_id
     GROUP BY c.id ORDER BY c.number`);
  return rows.map(r => ({ ...r, available: Math.max(0, r.stock_limit - r.paid - r.reserved) }));
}

function csvResponse(name: string, rows: any[][]) {
  return new Response(toCsv(rows), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' },
  });
}

const COLLECTION_FIELDS = ['number', 'slug', 'title', 'theme', 'colour_name', 'colour_hex', 'description', 'contents', 'images', 'price_kobo', 'stock_limit', 'status', 'dispatch_window', 'production_note'] as const;
function validateCollection(b: any, partial: boolean) {
  const out: Record<string, any> = {};
  for (const k of COLLECTION_FIELDS) {
    if (!(k in b)) { if (!partial && ['number', 'slug', 'title', 'price_kobo'].includes(k)) throw new HttpError(400, `Missing ${k}`); continue; }
    const v = b[k];
    switch (k) {
      case 'number': case 'stock_limit': case 'price_kobo':
        if (!Number.isInteger(v) || v < 0 || v > 1_000_000_000) throw new HttpError(400, `Invalid ${k}`);
        if (k === 'price_kobo' && v < 10000) throw new HttpError(400, 'Price looks too low (must be at least ₦100).');
        out[k] = v; break;
      case 'slug': if (!/^[a-z0-9-]{3,80}$/.test(v)) throw new HttpError(400, 'Web address must use lowercase letters, numbers and dashes.'); out[k] = v; break;
      case 'colour_hex': if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new HttpError(400, 'Colour must look like #E9C3CB'); out[k] = v; break;
      case 'status': if (!['draft', 'coming_soon', 'available', 'sold_out', 'archived'].includes(v)) throw new HttpError(400, 'Invalid status'); out[k] = v; break;
      case 'contents':
        if (!Array.isArray(v) || v.length > 20 || v.some((x: any) => typeof x?.name !== 'string')) throw new HttpError(400, 'Invalid contents');
        out[k] = JSON.stringify(v.map((x: any) => ({ name: str(x.name, 80), detail: str(x.detail ?? '', 240) }))); break;
      case 'images':
        if (!Array.isArray(v) || v.length > 12 || v.some((x: any) => typeof x?.src !== 'string' || !/^(\/|https:\/\/)/.test(x.src))) throw new HttpError(400, 'Images need a path starting with / or https://');
        out[k] = JSON.stringify(v.map((x: any) => ({ src: str(x.src, 400), alt: str(x.alt ?? '', 200), kind: x.kind === 'photo' ? 'photo' : 'illustration' }))); break;
      default: out[k] = str(v, k === 'description' ? 1200 : 300);
    }
  }
  return out;
}

export default handler(async (req, url) => {
  const db = await getDb();
  const admin = await requireAdmin(db, req);
  const path = url.pathname.replace(/^\/api\/admin\/?/, '').replace(/\/$/, '');
  const m = req.method;
  const seg = path.split('/');

  if (path === 'overview' && m === 'GET') return json(200, await overview(db));
  if (path === 'inventory' && m === 'GET') return json(200, { inventory: await inventory(db) });

  // ── orders ────────────────────────────────────────────────
  if (path === 'orders' && m === 'GET') {
    await expireReservations(db);
    const status = url.searchParams.get('status') || '', qs = (url.searchParams.get('q') || '').trim().toLowerCase();
    const zone = url.searchParams.get('zone') || '', collection = Number(url.searchParams.get('collection') || 0);
    const where: string[] = [], p: unknown[] = [];
    if (status === 'active') where.push(`o.status NOT IN ('expired','payment_failed')`);
    else if (status === 'to_fulfil') where.push(`o.status IN ('paid','preparing','packed','ready_for_dispatch')`);
    else if (status && (ALL_STATUSES as readonly string[]).includes(status)) { p.push(status); where.push(`o.status=$${p.length}`); }
    if (qs) { p.push('%' + qs + '%'); where.push(`(lower(c.full_name) LIKE $${p.length} OR c.email LIKE $${p.length} OR lower(o.order_number) LIKE $${p.length} OR c.phone LIKE $${p.length})`); }
    if (zone) { p.push(zone); where.push(`o.ship_zone=$${p.length}`); }
    if (collection) { p.push(collection); where.push(`col.number=$${p.length}`); }
    const { rows } = await db.query<any>(
      `SELECT o.id, o.order_number, o.status, o.purchase_type, o.amount_kobo, o.created_at, o.paid_at, o.ship_zone,
              c.full_name, c.email, c.phone, col.number AS collection_number, col.title AS collection_title, col.colour_hex
         FROM orders o JOIN customers c ON c.id=o.customer_id JOIN order_items oi ON oi.order_id=o.id JOIN collections col ON col.id=oi.collection_id
        ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY o.created_at DESC LIMIT 500`, p);
    return json(200, { orders: rows });
  }
  if (seg[0] === 'orders' && seg[1] && /^[0-9a-f-]{36}$/.test(seg[1])) {
    const id = seg[1];
    if (!seg[2] && m === 'GET') {
      const { rows } = await db.query<any>(
        `SELECT o.*, c.full_name, c.email, c.phone, col.number AS collection_number, col.title AS collection_title, col.colour_hex,
                d.method AS dispatch_method, d.rider_note, d.dispatched_at, d.delivered_at
           FROM orders o JOIN customers c ON c.id=o.customer_id JOIN order_items oi ON oi.order_id=o.id
           JOIN collections col ON col.id=oi.collection_id LEFT JOIN dispatches d ON d.order_id=o.id WHERE o.id=$1`, [id]);
      if (!rows[0]) throw new HttpError(404, 'Order not found');
      const { access_token_hash, checkout_url, ...order } = rows[0];
      const [events, payments] = await Promise.all([
        db.query('SELECT from_status, to_status, actor, note, created_at FROM order_events WHERE order_id=$1 ORDER BY id', [id]),
        db.query('SELECT reference, amount_kobo, currency, status, channel, paid_at, verified_via, created_at FROM payments WHERE order_id=$1', [id]),
      ]);
      return json(200, { order, events: events.rows, payments: payments.rows, allowedNext: allowedNext(order.status) });
    }
    if (seg[2] === 'status' && m === 'POST') {
      const b = await readJson(req, 2000);
      const to = str(b.status, 30), note = str(b.note, 300);
      const notify = b.notify !== false;
      const result = await db.tx(async q => {
        const { rows } = await q.query<any>('SELECT o.*, c.email, c.full_name FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=$1 FOR UPDATE OF o', [id]);
        const o = rows[0];
        if (!o) throw new HttpError(404, 'Order not found');
        if (!allowedNext(o.status).includes(to)) throw new HttpError(409, `An order that is "${o.status}" can't be moved to "${to}".`);
        if (o.status === 'needs_review' && to === 'paid') {
          const { rows: it } = await q.query<any>('SELECT collection_id FROM order_items WHERE order_id=$1', [id]);
          const stock = await stockFor(q, it[0].collection_id, id);
          if (stock.available <= 0 && b.overrideStock !== true) throw new HttpError(409, 'No stock left for this edition. Increase the stock limit first, or tick "override".');
        }
        await q.query('UPDATE orders SET status=$2, updated_at=now() WHERE id=$1', [id, to]);
        if (to === 'dispatched') await q.query(`INSERT INTO dispatches(order_id, method, rider_note, dispatched_at) VALUES ($1,$2,$3,now())
             ON CONFLICT (order_id) DO UPDATE SET method=EXCLUDED.method, rider_note=EXCLUDED.rider_note, dispatched_at=now()`, [id, str(b.method, 80), str(b.riderNote, 200)]);
        if (to === 'delivered') await q.query(`INSERT INTO dispatches(order_id, delivered_at) VALUES ($1, now()) ON CONFLICT (order_id) DO UPDATE SET delivered_at=now()`, [id]);
        await logEvent(q, id, o.status, to, admin.email, note);
        return o;
      });
      if (notify && (to === 'preparing' || to === 'dispatched' || to === 'delivered')) {
        const s = await getSettings(db);
        await sendEmail(db, result.email, 'order_' + to, templates.order_status({
          first_name: result.full_name.split(' ')[0], order_number: result.order_number, status: to, link: `${env.siteUrl}/account`, contact: s.support_contact,
        }), `order_${to}:${id}`);
      }
      return json(200, { ok: true });
    }
    if (seg[2] === 'note' && m === 'POST') {
      const b = await readJson(req, 2000);
      await db.query('UPDATE orders SET admin_note=$2 WHERE id=$1', [id, str(b.note, 1000)]);
      await logEvent(db, id, null, null, admin.email, 'Note updated');
      return json(200, { ok: true });
    }
  }

  // ── customers ─────────────────────────────────────────────
  if (path === 'customers' && m === 'GET') {
    const qs = (url.searchParams.get('q') || '').trim().toLowerCase(), zone = url.searchParams.get('zone') || '';
    const p: unknown[] = []; const where: string[] = [];
    if (qs) { p.push('%' + qs + '%'); where.push(`(lower(c.full_name) LIKE $1 OR c.email LIKE $1 OR c.phone LIKE $1)`); }
    if (zone) { p.push(zone); where.push(`a.zone_name=$${p.length}`); }
    const { rows } = await db.query<any>(
      `SELECT c.id, c.full_name, c.email, c.phone, c.created_at, c.marketing_consent, a.zone_name,
         count(o.id) FILTER (WHERE o.status IN ${COMMITTED_SQL})::int AS paid_orders,
         count(o.id) FILTER (WHERE o.status IN ('pending_payment','payment_failed','expired'))::int AS unpaid_orders,
         EXISTS (SELECT 1 FROM waitlist w WHERE w.email=c.email) AS on_waitlist,
         (SELECT count(*) FROM customers c2 WHERE c2.id<>c.id AND (c2.phone=c.phone AND c.phone<>'' OR lower(c2.full_name)=lower(c.full_name)))::int AS possible_duplicates
       FROM customers c
       LEFT JOIN LATERAL (SELECT zone_name FROM addresses WHERE customer_id=c.id AND is_default ORDER BY created_at DESC LIMIT 1) a ON true
       LEFT JOIN orders o ON o.customer_id=c.id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       GROUP BY c.id, a.zone_name ORDER BY c.created_at DESC LIMIT 500`, p);
    return json(200, { customers: rows });
  }
  if (seg[0] === 'customers' && /^[0-9a-f-]{36}$/.test(seg[1] || '') && m === 'GET') {
    const { rows } = await db.query<any>('SELECT * FROM customers WHERE id=$1', [seg[1]]);
    if (!rows[0]) throw new HttpError(404, 'Customer not found');
    const [orders, addresses, subs] = await Promise.all([
      db.query(`SELECT o.id, o.order_number, o.status, o.amount_kobo, o.created_at, o.purchase_type, col.title AS collection_title
                FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN collections col ON col.id=oi.collection_id WHERE o.customer_id=$1 ORDER BY o.created_at DESC`, [seg[1]]),
      db.query('SELECT line, zone_name, instructions, is_default, created_at FROM addresses WHERE customer_id=$1 ORDER BY created_at DESC', [seg[1]]),
      db.query('SELECT status, amount_kobo, next_payment_date, paystack_subscription_code, created_at FROM subscriptions WHERE customer_id=$1 ORDER BY created_at DESC', [seg[1]]),
    ]);
    return json(200, { customer: rows[0], orders: orders.rows, addresses: addresses.rows, subscriptions: subs.rows });
  }

  // ── address change requests ──────────────────────────────
  if (path === 'address-requests' && m === 'GET') {
    const { rows } = await db.query(`SELECT r.*, c.full_name, c.email FROM address_change_requests r JOIN customers c ON c.id=r.customer_id ORDER BY (r.status='open') DESC, r.created_at DESC LIMIT 200`);
    return json(200, { requests: rows });
  }
  if (seg[0] === 'address-requests' && /^[0-9a-f-]{36}$/.test(seg[1] || '') && m === 'POST') {
    const b = await readJson(req, 500);
    const decision = b.decision === 'apply' ? 'applied' : 'declined';
    await db.tx(async q => {
      const { rows } = await q.query<any>(`UPDATE address_change_requests SET status=$2, resolved_at=now() WHERE id=$1 AND status='open' RETURNING *`, [seg[1], decision]);
      if (!rows[0]) throw new HttpError(409, 'This request was already handled.');
      if (decision === 'applied') {
        const r = rows[0];
        const { rows: z } = await q.query<any>('SELECT id FROM delivery_zones WHERE name=$1', [r.new_zone_name]);
        await q.query('UPDATE addresses SET is_default=false WHERE customer_id=$1', [r.customer_id]);
        await q.query('INSERT INTO addresses(customer_id, line, zone_id, zone_name) VALUES ($1,$2,$3,$4)', [r.customer_id, r.new_line, z[0]?.id ?? null, r.new_zone_name]);
        // update not-yet-dispatched orders
        const { rows: os } = await q.query<any>(`UPDATE orders SET ship_line=$2, ship_zone=$3, updated_at=now() WHERE customer_id=$1 AND status IN ('paid','preparing','packed') RETURNING id`, [r.customer_id, r.new_line, r.new_zone_name]);
        for (const o of os) await logEvent(q, o.id, null, null, admin.email, 'Delivery address updated from customer request');
      }
    });
    return json(200, { ok: true });
  }

  // ── waitlist ──────────────────────────────────────────────
  if (path === 'waitlist' && m === 'GET') {
    const qs = (url.searchParams.get('q') || '').trim().toLowerCase();
    const { rows } = await db.query<any>(
      `SELECT w.*, EXISTS (SELECT 1 FROM customers c JOIN orders o ON o.customer_id=c.id WHERE c.email=w.email AND o.status IN ${COMMITTED_SQL}) AS has_ordered
         FROM waitlist w ${qs ? 'WHERE lower(w.name) LIKE $1 OR w.email LIKE $1 OR w.whatsapp LIKE $1' : ''} ORDER BY w.joined_at ASC LIMIT 2000`, qs ? ['%' + qs + '%'] : []);
    return json(200, { waitlist: rows });
  }
  if (path === 'waitlist/import' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 2_000_000);
    if (typeof b.csv !== 'string') throw new HttpError(400, 'Please choose the CSV file exported from Netlify Forms.');
    return json(200, await importWaitlistCsv(db, b.csv, { dryRun: b.dryRun === true }));
  }
  if (path === 'waitlist/invite' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 50_000);
    const s = await getSettings(db);
    if (!commerceState(s).oneTime) throw new HttpError(409, 'Open sales first (launch mode + "sales open"), then send invitations.');
    const ids: string[] = Array.isArray(b.ids) ? b.ids.filter((x: any) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500) : [];
    if (!ids.length) throw new HttpError(400, 'Select at least one sister to invite.');
    const { rows } = await db.query<any>('SELECT * FROM waitlist WHERE id = ANY($1::uuid[]) AND invited_at IS NULL', [ids]);
    const { rows: col } = await db.query<any>('SELECT slug FROM collections WHERE number=$1', [s.featured_collection]);
    let sent = 0, notSent = 0;
    for (const w of rows) {
      const r = await sendEmail(db, w.email, 'registration_open', templates.registration_open({ name: w.name.split(' ')[0], link: `${env.siteUrl}/collections/${col[0]?.slug ?? ''}`, contact: s.support_contact }), `invite:${s.featured_collection}:${w.email}`);
      if (r.status === 'sent') { sent++; await db.query('UPDATE waitlist SET invited_at=now() WHERE id=$1', [w.id]); } else notSent++;
    }
    return json(200, { sent, notSent, skippedAlreadyInvited: ids.length - rows.length });
  }

  // ── collections ───────────────────────────────────────────
  if (path === 'collections' && m === 'GET') return json(200, { collections: (await db.query('SELECT * FROM collections ORDER BY number')).rows });
  if (path === 'collections' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const v = validateCollection(await readJson(req, 20000), false);
    const keys = Object.keys(v);
    const { rows } = await db.query(`INSERT INTO collections(${keys.join(',')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, Object.values(v))
      .catch((e: any) => { if (String(e.message).includes('unique')) throw new HttpError(409, 'That collection number or web address is already used.'); throw e; });
    return json(201, { collection: rows[0] });
  }
  if (seg[0] === 'collections' && /^\d+$/.test(seg[1] || '') && m === 'PUT') {
    await requireAdmin(db, req, 'owner');
    const v = validateCollection(await readJson(req, 20000), true);
    if (!Object.keys(v).length) throw new HttpError(400, 'Nothing to update');
    if ('stock_limit' in v) {
      const st = await stockFor(db, Number(seg[1]));
      if (v.stock_limit < st.committed) throw new HttpError(409, `Stock can't go below the ${st.committed} packages already paid for.`);
    }
    const keys = Object.keys(v);
    const { rows } = await db.query(`UPDATE collections SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(', ')}, updated_at=now() WHERE id=$1 RETURNING *`, [Number(seg[1]), ...Object.values(v)])
      .catch((e: any) => { if (String(e.message).includes('unique')) throw new HttpError(409, 'That collection number or web address is already used.'); throw e; });
    if (!rows[0]) throw new HttpError(404, 'Collection not found');
    return json(200, { collection: rows[0] });
  }

  // ── settings & zones ──────────────────────────────────────
  if (path === 'settings' && m === 'GET') {
    const s = await getSettings(db);
    return json(200, { settings: s, commerce: commerceState(s), env: { paymentsEnabled: env.paymentsEnabled, webhookSecretSet: !!env.paystackWebhookSecret, emailConfigured: !!(env.resendKey && env.emailFrom), siteUrl: env.siteUrl } });
  }
  if (path === 'settings' && m === 'PUT') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 5000);
    const entries = Object.entries(b).filter(([k]) => k in SETTING_VALIDATORS) as [keyof Settings, any][];
    for (const [k, v] of entries) if (!SETTING_VALIDATORS[k](v)) throw new HttpError(400, `Invalid value for ${k}`);
    for (const [k, v] of entries) {
      await db.query(`INSERT INTO site_settings(key, value, updated_by) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now(), updated_by=EXCLUDED.updated_by`, [k, JSON.stringify(v), admin.email]);
    }
    const s = await getSettings(db);
    return json(200, { settings: s, commerce: commerceState(s) });
  }
  if (path === 'zones' && m === 'GET') return json(200, { zones: (await db.query('SELECT * FROM delivery_zones ORDER BY sort_order, name')).rows });
  if (path === 'zones' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 2000);
    const name = str(b.name, 60);
    if (name.length < 2) throw new HttpError(400, 'Please enter the area name.');
    const { rows } = await db.query(`INSERT INTO delivery_zones(name, active, sort_order) VALUES ($1,false,(SELECT COALESCE(max(sort_order),0)+1 FROM delivery_zones)) ON CONFLICT (name) DO NOTHING RETURNING *`, [name]);
    if (!rows[0]) throw new HttpError(409, 'That area already exists.');
    return json(201, { zone: rows[0] });
  }
  if (seg[0] === 'zones' && /^\d+$/.test(seg[1] || '') && m === 'PUT') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 2000);
    const fee = Number(b.extraFeeKobo ?? 0);
    if (!Number.isInteger(fee) || fee < 0) throw new HttpError(400, 'Invalid fee');
    await db.query('UPDATE delivery_zones SET active=$2, delivery_included=$3, extra_fee_kobo=$4, notes=$5 WHERE id=$1',
      [Number(seg[1]), b.active === true, b.deliveryIncluded !== false, fee, str(b.notes ?? '', 200)]);
    return json(200, { ok: true });
  }

  // ── exports (CSV) ─────────────────────────────────────────
  if (seg[0] === 'export' && m === 'GET') {
    if (seg[1] === 'fulfilment') {
      const { rows } = await db.query<any>(
        `SELECT o.order_number, o.status, col.number, col.title, o.ship_name, o.ship_phone, o.ship_line, o.ship_zone, o.ship_instructions, o.paid_at
           FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN collections col ON col.id=oi.collection_id
          WHERE o.status IN ('paid','preparing','packed','ready_for_dispatch') ORDER BY o.ship_zone, o.paid_at`);
      return csvResponse('fulfilment', [['Order', 'Status', 'Collection', 'Edition', 'Name', 'Phone', 'Address', 'Area', 'Delivery notes', 'Paid at'],
        ...rows.map(r => [r.order_number, r.status, r.number, r.title, r.ship_name, r.ship_phone, r.ship_line, r.ship_zone, r.ship_instructions, r.paid_at && new Date(r.paid_at).toISOString()])]);
    }
    if (seg[1] === 'customers') {
      const { rows } = await db.query<any>(`SELECT c.full_name, c.email, c.phone, c.marketing_consent, c.created_at,
          count(o.id) FILTER (WHERE o.status IN ${COMMITTED_SQL})::int AS paid FROM customers c LEFT JOIN orders o ON o.customer_id=c.id GROUP BY c.id ORDER BY c.created_at`);
      return csvResponse('customers', [['Name', 'Email', 'Phone', 'Marketing consent', 'Customer since', 'Paid orders'],
        ...rows.map(r => [r.full_name, r.email, r.phone, r.marketing_consent ? 'yes' : 'no', new Date(r.created_at).toISOString(), r.paid])]);
    }
    if (seg[1] === 'waitlist') {
      await requireAdmin(db, req, 'owner');
      const { rows } = await db.query<any>('SELECT name, email, whatsapp, source, joined_at, invited_at FROM waitlist ORDER BY joined_at');
      return csvResponse('waitlist', [['Name', 'Email', 'WhatsApp', 'Source', 'Joined', 'Invited'],
        ...rows.map(r => [r.name, r.email, r.whatsapp, r.source, new Date(r.joined_at).toISOString(), r.invited_at && new Date(r.invited_at).toISOString()])]);
    }
  }

  // ── system: emails, webhooks, admins ──────────────────────
  if (path === 'emails' && m === 'GET') {
    const { rows } = await db.query(`SELECT id, to_email, template, subject, status, error, created_at FROM email_log ORDER BY id DESC LIMIT 200`);
    return json(200, { emails: rows });
  }
  if (seg[0] === 'emails' && /^\d+$/.test(seg[1] || '') && m === 'GET') {
    const { rows } = await db.query<any>('SELECT html FROM email_log WHERE id=$1', [Number(seg[1])]);
    if (!rows[0]) throw new HttpError(404, 'Not found');
    return new Response(rows[0].html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:", 'Cache-Control': 'no-store' } });
  }
  if (path === 'webhooks' && m === 'GET') {
    const { rows } = await db.query(`SELECT id, event_type, status, attempts, last_error, received_at, processed_at, payload->'data'->>'reference' AS reference FROM webhook_events ORDER BY id DESC LIMIT 200`);
    return json(200, { events: rows });
  }
  if (seg[0] === 'webhooks' && /^\d+$/.test(seg[1] || '') && seg[2] === 'retry' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const r = await processStoredEvent(db, Number(seg[1]));
    return json(r.status === 200 ? 200 : 502, r.body);
  }
  if (path === 'admins' && m === 'GET') {
    await requireAdmin(db, req, 'owner');
    return json(200, { admins: (await db.query('SELECT id, email, role, active, created_at FROM admin_users ORDER BY created_at')).rows });
  }
  if (path === 'admins' && m === 'POST') {
    await requireAdmin(db, req, 'owner');
    const b = await readJson(req, 500);
    const email = str(b.email, 150).toLowerCase();
    if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email.');
    const role = b.role === 'owner' ? 'owner' : 'staff';
    await db.query(`INSERT INTO admin_users(email, role, active) VALUES ($1,$2,$3) ON CONFLICT (email) DO UPDATE SET role=EXCLUDED.role, active=EXCLUDED.active`, [email, role, b.active !== false]);
    if (b.active === false) await db.query(`DELETE FROM sessions WHERE email=$1 AND kind='admin'`, [email]);
    return json(200, { ok: true });
  }

  throw new HttpError(404, 'Not found');
});

export const config: Config = { path: ['/api/admin/*'] };
