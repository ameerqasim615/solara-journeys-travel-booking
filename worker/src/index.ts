import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Env = { DB: D1Database; JWT_SECRET?: string };
type Role = 'admin' | 'customer';
type AuthUser = { id: number; name: string; email: string; role: Role };
type Vars = { user?: AuthUser };

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use('*', cors({ origin: (o) => o ?? '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowHeaders: ['Content-Type', 'Authorization'] }));
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

/* ---------- crypto helpers (WebCrypto only, no paid services) ---------- */
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10);
  const salt = unb64(parts[2]);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  const expected = unb64(parts[3]);
  const actual = new Uint8Array(bits);
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

async function signToken(user: AuthUser, secret: string): Promise<string> {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ sub: user.id, name: user.name, email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 }));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64(sig).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const sig = unb64(parts[2].replace(/-/g, '+').replace(/_/g, '/'));
    const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const payload = JSON.parse(unb64url(parts[1]));
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: payload.sub, name: payload.name, email: payload.email, role: payload.role };
  } catch { return null; }
}

/* ---------- middleware ---------- */
const secret = (c: any): string => { if (!c.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured'); return c.env.JWT_SECRET; };

async function optionalAuth(c: any, next: any) {
  const header = c.req.header('Authorization') || '';
  if (header.startsWith('Bearer ')) {
    const user = await verifyToken(header.slice(7), secret(c));
    if (user) {
      const row = await c.env.DB.prepare('SELECT id,name,email,role,is_active FROM users WHERE id=?').bind(user.id).first();
      if (row && row.is_active === 1) c.set('user', { id: row.id, name: row.name, email: row.email, role: row.role });
    }
  }
  await next();
}
app.use('/api/*', optionalAuth);

const requireAuth = async (c: any, next: any) => {
  if (!c.get('user')) return c.json({ error: 'Please log in to continue.' }, 401);
  await next();
};
const requireAdmin = async (c: any, next: any) => {
  const u = c.get('user');
  if (!u) return c.json({ error: 'Please log in to continue.' }, 401);
  if (u.role !== 'admin') return c.json({ error: 'Admin access required.' }, 403);
  await next();
};

const hits = new Map<string, number[]>();
const rateLimit = async (c: any, next: any) => {
  const ip = c.req.header('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (arr.length >= 60) return c.json({ error: 'Too many attempts. Try again in a minute.' }, 429);
  arr.push(now); hits.set(ip, arr);
  await next();
};

/* ---------- helpers ---------- */
const emailOk = (e: unknown) => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;
const str = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';
async function body(c: any) { try { return await c.req.json(); } catch { return {}; } }
async function log(db: D1Database, userId: number | null, action: string, entity = '', entityId: number | null = null) {
  try { await db.prepare('INSERT INTO activity_log (user_id,action,entity,entity_id) VALUES (?,?,?,?)').bind(userId, action, entity, entityId).run(); } catch { /* non-fatal */ }
}
const pageParams = (q: any, defLimit = 9, maxLimit = 24) => ({
  page: Math.max(1, parseInt(q.page || '1', 10) || 1),
  limit: Math.min(maxLimit, Math.max(1, parseInt(q.limit || String(defLimit), 10) || defLimit)),
});
const paged = (data: any[], page: number, limit: number, total: number) => ({ data, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });

const CATEGORIES = ['beach', 'mountain', 'city', 'culture', 'adventure', 'family', 'honeymoon'];
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

async function attachPackageExtras(db: D1Database, rows: any[], userId?: number) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const ph = ids.map(() => '?').join(',');
  const imgs = await db.prepare(`SELECT package_id,url,alt,sort_order FROM package_images WHERE package_id IN (${ph}) ORDER BY sort_order`).bind(...ids).all();
  const incs = await db.prepare(`SELECT package_id,item FROM package_includes WHERE package_id IN (${ph})`).bind(...ids).all();
  let wish = new Set<number>();
  if (userId) {
    const w = await db.prepare(`SELECT package_id FROM wishlist WHERE user_id=? AND package_id IN (${ph})`).bind(userId, ...ids).all();
    wish = new Set((w.results as any[]).map((r) => r.package_id));
  }
  for (const r of rows) {
    r.images = imgs.results.filter((i: any) => i.package_id === r.id).map((i: any) => ({ url: i.url, alt: i.alt }));
    if (!r.images.length && r.image_url) r.images = [{ url: r.image_url, alt: r.title }];
    r.includes = incs.results.filter((i: any) => i.package_id === r.id).map((i: any) => i.item);
    r.featured = !!r.featured;
    r.is_active = !!r.is_active;
    r.avg_rating = r.avg_rating ? Math.round(r.avg_rating * 10) / 10 : null;
    r.in_wishlist = wish.has(r.id);
  }
  return rows;
}

const PKG_SELECT = `SELECT p.*, d.name AS destination_name, d.country AS destination_country, d.slug AS destination_slug,
  (SELECT AVG(rating) FROM reviews WHERE package_id=p.id) AS avg_rating,
  (SELECT COUNT(*) FROM reviews WHERE package_id=p.id) AS review_count
  FROM packages p JOIN destinations d ON d.id=p.destination_id`;

const BOOKING_SELECT = `SELECT b.*, p.title AS package_title, p.slug AS package_slug, p.image_url AS package_image,
  p.duration_days, d.name AS destination_name, d.country AS destination_country, u.name AS customer_name, u.email AS customer_email
  FROM bookings b JOIN packages p ON p.id=b.package_id JOIN destinations d ON d.id=p.destination_id JOIN users u ON u.id=b.user_id`;

/* ---------- health & meta ---------- */
app.get('/api/health', (c) => c.json({ ok: true, service: 'solara-api' }));

app.get('/api/meta', async (c) => {
  const stats: any = await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM destinations WHERE is_active=1) AS destinations,
    (SELECT COUNT(*) FROM packages WHERE is_active=1) AS packages,
    (SELECT COUNT(*) FROM bookings WHERE status IN ('confirmed','completed')) AS bookings,
    (SELECT COUNT(*) FROM reviews) AS reviews,
    (SELECT COALESCE(AVG(rating),0) FROM reviews) AS avg_rating`).first();
  stats.avg_rating = Math.round(stats.avg_rating * 10) / 10;
  return c.json({ stats, categories: CATEGORIES });
});

/* ---------- auth ---------- */
app.post('/api/auth/register', rateLimit, async (c) => {
  const b = await body(c);
  if (!str(b.name, 2, 80)) return c.json({ error: 'Name must be 2-80 characters.' }, 400);
  if (!emailOk(b.email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (typeof b.password !== 'string' || b.password.length < 8) return c.json({ error: 'Password must be at least 8 characters.' }, 400);
  const email = b.email.trim().toLowerCase();
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
  if (existing) return c.json({ error: 'An account with this email already exists.' }, 409);
  const hash = await hashPassword(b.password);
  const res = await c.env.DB.prepare('INSERT INTO users (name,email,password_hash,role,phone) VALUES (?,?,?,?,?)')
    .bind(b.name.trim(), email, hash, 'customer', b.phone ? String(b.phone).slice(0, 30) : null).run();
  const user: AuthUser = { id: Number(res.meta.last_row_id), name: b.name.trim(), email, role: 'customer' };
  await log(c.env.DB, user.id, 'register', 'user', user.id);
  return c.json({ token: await signToken(user, secret(c)), user }, 201);
});

app.post('/api/auth/login', rateLimit, async (c) => {
  const b = await body(c);
  if (!emailOk(b.email) || typeof b.password !== 'string') return c.json({ error: 'Enter your email and password.' }, 400);
  const row: any = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(b.email.trim().toLowerCase()).first();
  if (!row || !(await verifyPassword(b.password, row.password_hash))) return c.json({ error: 'Invalid email or password.' }, 401);
  if (row.is_active !== 1) return c.json({ error: 'This account has been deactivated. Contact the administrator.' }, 403);
  const user: AuthUser = { id: row.id, name: row.name, email: row.email, role: row.role };
  await log(c.env.DB, user.id, 'login', 'user', user.id);
  return c.json({ token: await signToken(user, secret(c)), user });
});

app.post('/api/auth/logout', requireAuth, async (c) => c.json({ ok: true }));
app.get('/api/auth/me', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const row: any = await c.env.DB.prepare('SELECT id,name,email,role,phone,created_at FROM users WHERE id=?').bind(u.id).first();
  return c.json({ user: row });
});

/* ---------- destinations (public) ---------- */
app.get('/api/destinations', async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 12);
  const where: string[] = ['d.is_active=1']; const binds: any[] = [];
  if (q.search) { where.push('(d.name LIKE ? OR d.country LIKE ? OR d.tagline LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s); }
  if (q.featured === '1') where.push('d.featured=1');
  const sorts: Record<string, string> = { name: 'd.name ASC', newest: 'd.created_at DESC', packages: 'package_count DESC' };
  const order = sorts[q.sort || 'name'] || sorts.name;
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM destinations d WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`SELECT d.*,
      (SELECT COUNT(*) FROM packages WHERE destination_id=d.id AND is_active=1) AS package_count,
      (SELECT MIN(price_per_person) FROM packages WHERE destination_id=d.id AND is_active=1) AS from_price
    FROM destinations d WHERE ${whereSql} ORDER BY d.featured DESC, ${order} LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  const data = (rows.results as any[]).map((r) => ({ ...r, featured: !!r.featured, is_active: !!r.is_active }));
  return c.json(paged(data, page, limit, totalRow.n));
});

app.get('/api/destinations/:slug', async (c) => {
  const row: any = await c.env.DB.prepare('SELECT * FROM destinations WHERE slug=?').bind(c.req.param('slug')).first();
  if (!row) return c.json({ error: 'Destination not found.' }, 404);
  const u = c.get('user');
  if (!row.is_active && u?.role !== 'admin') return c.json({ error: 'Destination not found.' }, 404);
  row.featured = !!row.featured; row.is_active = !!row.is_active;
  const pkgs = await c.env.DB.prepare(`${PKG_SELECT} WHERE p.destination_id=? AND p.is_active=1 ORDER BY p.featured DESC, p.price_per_person ASC`).bind(row.id).all();
  row.packages = await attachPackageExtras(c.env.DB, pkgs.results as any[], u?.id);
  const reviews = await c.env.DB.prepare(`SELECT r.*, u.name AS reviewer_name, p.title AS package_title FROM reviews r
    JOIN users u ON u.id=r.user_id JOIN packages p ON p.id=r.package_id WHERE p.destination_id=? ORDER BY r.created_at DESC LIMIT 6`).bind(row.id).all();
  row.reviews = reviews.results;
  return c.json({ data: row });
});

/* ---------- packages (public search/filter/sort/pagination) ---------- */
app.get('/api/packages', async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 9);
  const where: string[] = ['p.is_active=1', 'd.is_active=1']; const binds: any[] = [];
  if (q.search) { where.push('(p.title LIKE ? OR p.description LIKE ? OR d.name LIKE ? OR d.country LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s, s); }
  if (q.destination) { where.push('d.slug=?'); binds.push(q.destination); }
  if (q.destination_id) { where.push('p.destination_id=?'); binds.push(+q.destination_id); }
  if (q.category && CATEGORIES.includes(q.category)) { where.push('p.category=?'); binds.push(q.category); }
  if (q.min_price) { where.push('p.price_per_person>=?'); binds.push(+q.min_price); }
  if (q.max_price) { where.push('p.price_per_person<=?'); binds.push(+q.max_price); }
  if (q.min_days) { where.push('p.duration_days>=?'); binds.push(+q.min_days); }
  if (q.max_days) { where.push('p.duration_days<=?'); binds.push(+q.max_days); }
  if (q.featured === '1') where.push('p.featured=1');
  const sorts: Record<string, string> = {
    newest: 'p.created_at DESC', price_asc: 'p.price_per_person ASC', price_desc: 'p.price_per_person DESC',
    duration_asc: 'p.duration_days ASC', duration_desc: 'p.duration_days DESC', rating: 'avg_rating DESC',
  };
  const order = sorts[q.sort || 'newest'] || sorts.newest;
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM packages p JOIN destinations d ON d.id=p.destination_id WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`${PKG_SELECT} WHERE ${whereSql} ORDER BY p.featured DESC, ${order} LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  const data = await attachPackageExtras(c.env.DB, rows.results as any[], c.get('user')?.id);
  return c.json(paged(data, page, limit, totalRow.n));
});

app.get('/api/packages/:slug', async (c) => {
  const row: any = await c.env.DB.prepare(`${PKG_SELECT} WHERE p.slug=?`).bind(c.req.param('slug')).first();
  if (!row) return c.json({ error: 'Tour package not found.' }, 404);
  const u = c.get('user');
  if (!row.is_active && u?.role !== 'admin') return c.json({ error: 'Tour package not found.' }, 404);
  const [full] = await attachPackageExtras(c.env.DB, [row], u?.id);
  const dest: any = await c.env.DB.prepare('SELECT * FROM destinations WHERE id=?').bind(row.destination_id).first();
  full.destination = dest ? { ...dest, featured: !!dest.featured, is_active: !!dest.is_active } : null;
  const reviews = await c.env.DB.prepare(`SELECT r.*, u.name AS reviewer_name FROM reviews r JOIN users u ON u.id=r.user_id
    WHERE r.package_id=? ORDER BY r.created_at DESC`).bind(row.id).all();
  full.reviews = reviews.results;
  const similar = await c.env.DB.prepare(`${PKG_SELECT} WHERE p.is_active=1 AND p.id<>? AND (p.destination_id=? OR p.category=?) ORDER BY p.featured DESC LIMIT 3`)
    .bind(row.id, row.destination_id, row.category).all();
  full.similar = await attachPackageExtras(c.env.DB, similar.results as any[], u?.id);
  return c.json({ data: full });
});

/* ---------- reviews ---------- */
app.get('/api/packages/:id/reviews', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT r.*, u.name AS reviewer_name FROM reviews r JOIN users u ON u.id=r.user_id
    WHERE r.package_id=? ORDER BY r.created_at DESC`).bind(+c.req.param('id')).all();
  return c.json({ data: rows.results });
});

app.post('/api/reviews', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const b = await body(c);
  const packageId = +b.package_id;
  if (!packageId) return c.json({ error: 'Package is required.' }, 400);
  if (!Number.isInteger(+b.rating) || +b.rating < 1 || +b.rating > 5) return c.json({ error: 'Rating must be between 1 and 5 stars.' }, 400);
  if (!str(b.comment, 5, 2000)) return c.json({ error: 'Review must be 5-2000 characters.' }, 400);
  if (b.title && !str(b.title, 0, 120)) return c.json({ error: 'Review title is too long.' }, 400);
  const pkg = await c.env.DB.prepare('SELECT id FROM packages WHERE id=? AND is_active=1').bind(packageId).first();
  if (!pkg) return c.json({ error: 'Tour package not found.' }, 404);
  const existing = await c.env.DB.prepare('SELECT id FROM reviews WHERE user_id=? AND package_id=?').bind(u.id, packageId).first();
  if (existing) return c.json({ error: 'You have already reviewed this tour. One review per traveler keeps ratings honest.' }, 409);
  const res = await c.env.DB.prepare('INSERT INTO reviews (user_id,package_id,rating,title,comment) VALUES (?,?,?,?,?)')
    .bind(u.id, packageId, +b.rating, (b.title || '').trim(), b.comment.trim()).run();
  await log(c.env.DB, u.id, 'review.create', 'package', packageId);
  return c.json({ id: Number(res.meta.last_row_id), message: 'Thanks! Your review is live.' }, 201);
});

app.delete('/api/reviews/:id', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const row: any = await c.env.DB.prepare('SELECT user_id FROM reviews WHERE id=?').bind(+c.req.param('id')).first();
  if (!row) return c.json({ error: 'Review not found.' }, 404);
  if (u.role !== 'admin' && row.user_id !== u.id) return c.json({ error: 'You can only delete your own reviews.' }, 403);
  await c.env.DB.prepare('DELETE FROM reviews WHERE id=?').bind(+c.req.param('id')).run();
  return c.json({ ok: true, message: 'Review deleted.' });
});

/* ---------- wishlist ---------- */
app.post('/api/wishlist/:id', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const pkg = await c.env.DB.prepare('SELECT id FROM packages WHERE id=? AND is_active=1').bind(id).first();
  if (!pkg) return c.json({ error: 'Tour package not found.' }, 404);
  const existing = await c.env.DB.prepare('SELECT 1 FROM wishlist WHERE user_id=? AND package_id=?').bind(u.id, id).first();
  if (existing) {
    await c.env.DB.prepare('DELETE FROM wishlist WHERE user_id=? AND package_id=?').bind(u.id, id).run();
    return c.json({ in_wishlist: false, message: 'Removed from your wishlist.' });
  }
  await c.env.DB.prepare('INSERT INTO wishlist (user_id,package_id) VALUES (?,?)').bind(u.id, id).run();
  return c.json({ in_wishlist: true, message: 'Saved to your wishlist.' });
});

/* ---------- bookings ---------- */
app.post('/api/bookings', requireAuth, rateLimit, async (c) => {
  const u = c.get('user') as AuthUser;
  const b = await body(c);
  const packageId = +b.package_id;
  const travelers = +b.travelers;
  if (!packageId) return c.json({ error: 'Please choose a tour package.' }, 400);
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 30) return c.json({ error: 'Travelers must be between 1 and 30.' }, 400);
  if (!str(b.travel_date, 10, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(b.travel_date)) return c.json({ error: 'Choose a valid travel date.' }, 400);
  const travelDate = new Date(`${b.travel_date}T00:00:00Z`);
  if (Number.isNaN(travelDate.getTime()) || travelDate.getTime() < Date.now() - 24 * 3600 * 1000)
    return c.json({ error: 'Travel date must be in the future.' }, 400);
  if (!str(b.contact_name, 2, 80)) return c.json({ error: 'Please enter the lead traveler name.' }, 400);
  if (!emailOk(b.contact_email)) return c.json({ error: 'Enter a valid contact email.' }, 400);
  if (b.special_requests && !str(b.special_requests, 0, 1000)) return c.json({ error: 'Special requests are too long.' }, 400);
  const pkg: any = await c.env.DB.prepare('SELECT * FROM packages WHERE id=? AND is_active=1').bind(packageId).first();
  if (!pkg) return c.json({ error: 'Tour package not found.' }, 404);
  if (travelers > pkg.group_size) return c.json({ error: `This tour takes at most ${pkg.group_size} travelers per departure.` }, 400);
  const total = pkg.price_per_person * travelers;
  let ref = '';
  for (let i = 0; i < 5; i++) {
    ref = `SOL-${1000 + Math.floor(Math.random() * 9000)}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    if (!(await c.env.DB.prepare('SELECT id FROM bookings WHERE booking_ref=?').bind(ref).first())) break;
  }
  const res = await c.env.DB.prepare(`INSERT INTO bookings
    (booking_ref,user_id,package_id,travel_date,travelers,price_per_person,total_price,status,contact_name,contact_email,contact_phone,special_requests)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(ref, u.id, packageId, b.travel_date, travelers, pkg.price_per_person, total, 'pending',
      b.contact_name.trim(), b.contact_email.trim().toLowerCase(),
      b.contact_phone ? String(b.contact_phone).slice(0, 30) : null, (b.special_requests || '').trim()).run();
  const id = Number(res.meta.last_row_id);
  await log(c.env.DB, u.id, 'booking.create', 'booking', id);
  return c.json({ id, booking_ref: ref, total_price: total, price_per_person: pkg.price_per_person, travelers, status: 'pending',
    message: `Booking ${ref} received. We will confirm your seats shortly.` }, 201);
});

app.post('/api/bookings/:id/cancel', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const id = +c.req.param('id');
  const row: any = await c.env.DB.prepare('SELECT * FROM bookings WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'Booking not found.' }, 404);
  if (u.role !== 'admin' && row.user_id !== u.id) return c.json({ error: 'You can only cancel your own bookings.' }, 403);
  if (row.status === 'cancelled') return c.json({ error: 'This booking is already cancelled.' }, 400);
  if (row.status === 'completed') return c.json({ error: 'Completed trips cannot be cancelled.' }, 400);
  await c.env.DB.prepare("UPDATE bookings SET status='cancelled',updated_at=datetime('now') WHERE id=?").bind(id).run();
  await log(c.env.DB, u.id, 'booking.cancel', 'booking', id);
  return c.json({ ok: true, status: 'cancelled', message: `Booking ${row.booking_ref} cancelled.` });
});

/* ---------- customer dashboard ---------- */
app.get('/api/me/dashboard', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const stats: any = await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM bookings WHERE user_id=?) AS bookings,
    (SELECT COUNT(*) FROM bookings WHERE user_id=? AND status IN ('pending','confirmed')) AS upcoming,
    (SELECT COUNT(*) FROM wishlist WHERE user_id=?) AS wishlist,
    (SELECT COUNT(*) FROM reviews WHERE user_id=?) AS reviews,
    (SELECT COALESCE(SUM(total_price),0) FROM bookings WHERE user_id=? AND status<>'cancelled') AS total_spent`)
    .bind(u.id, u.id, u.id, u.id, u.id).first();
  return c.json({ stats });
});

app.get('/api/me/bookings', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`${BOOKING_SELECT} WHERE b.user_id=? ORDER BY b.created_at DESC`).bind(u.id).all();
  return c.json({ data: rows.results });
});

app.get('/api/me/wishlist', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`${PKG_SELECT} JOIN wishlist w ON w.package_id=p.id WHERE w.user_id=? ORDER BY w.created_at DESC`).bind(u.id).all();
  return c.json({ data: await attachPackageExtras(c.env.DB, rows.results as any[], u.id) });
});

app.get('/api/me/reviews', requireAuth, async (c) => {
  const u = c.get('user') as AuthUser;
  const rows = await c.env.DB.prepare(`SELECT r.*, p.title AS package_title, p.slug AS package_slug FROM reviews r
    JOIN packages p ON p.id=r.package_id WHERE r.user_id=? ORDER BY r.created_at DESC`).bind(u.id).all();
  return c.json({ data: rows.results });
});

/* ---------- inquiries / contact ---------- */
app.post('/api/inquiries', rateLimit, async (c) => {
  const b = await body(c);
  if (!str(b.name, 2, 80)) return c.json({ error: 'Please enter your name.' }, 400);
  if (!emailOk(b.email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (!str(b.message, 5, 2000)) return c.json({ error: 'Message must be 5-2000 characters.' }, 400);
  if (b.subject && !str(b.subject, 0, 140)) return c.json({ error: 'Subject is too long.' }, 400);
  let packageId: number | null = null;
  if (b.package_id) {
    const pkg = await c.env.DB.prepare('SELECT id FROM packages WHERE id=?').bind(+b.package_id).first();
    if (!pkg) return c.json({ error: 'Tour package not found.' }, 404);
    packageId = +b.package_id;
  }
  const u = c.get('user');
  const res = await c.env.DB.prepare('INSERT INTO inquiries (package_id,user_id,name,email,phone,subject,message) VALUES (?,?,?,?,?,?,?)')
    .bind(packageId, u?.id ?? null, b.name.trim(), b.email.trim().toLowerCase(),
      b.phone ? String(b.phone).slice(0, 30) : null, (b.subject || '').trim(), b.message.trim()).run();
  await log(c.env.DB, u?.id ?? null, 'inquiry.create', 'inquiry', Number(res.meta.last_row_id));
  return c.json({ id: Number(res.meta.last_row_id), message: 'Thanks! Our travel team will reply within one business day.' }, 201);
});

/* ---------- admin: validation + slug helpers ---------- */
async function uniqueSlug(db: D1Database, table: string, name: string, excludeId = 0) {
  let slug = slugify(name); let n = 2;
  while (await db.prepare(`SELECT id FROM ${table} WHERE slug=? AND id<>?`).bind(slug, excludeId).first()) slug = `${slugify(name)}-${n++}`;
  return slug;
}

function validateDestination(b: any): string | null {
  if (!str(b.name, 2, 80)) return 'Destination name must be 2-80 characters.';
  if (!str(b.country, 2, 80)) return 'Country is required.';
  if (b.description && !str(b.description, 0, 5000)) return 'Description is too long.';
  if (b.image_url && !/^https?:\/\//.test(b.image_url)) return 'Image must be an http(s) URL.';
  return null;
}

function validatePackage(b: any): string | null {
  if (!str(b.title, 5, 140)) return 'Title must be 5-140 characters.';
  if (!+b.destination_id) return 'Please choose a destination.';
  if (!CATEGORIES.includes(b.category)) return 'Invalid category.';
  if (!Number.isFinite(+b.price_per_person) || +b.price_per_person <= 0 || +b.price_per_person > 1_000_000) return 'Enter a valid price per person.';
  if (!Number.isInteger(+b.duration_days) || +b.duration_days < 1 || +b.duration_days > 60) return 'Duration must be 1-60 days.';
  if (b.duration_nights !== undefined && (!Number.isInteger(+b.duration_nights) || +b.duration_nights < 0 || +b.duration_nights > 59)) return 'Invalid nights.';
  if (b.group_size !== undefined && (!Number.isInteger(+b.group_size) || +b.group_size < 1 || +b.group_size > 100)) return 'Invalid group size.';
  if (b.description && !str(b.description, 0, 5000)) return 'Description is too long.';
  if (b.image_url && !/^https?:\/\//.test(b.image_url)) return 'Image must be an http(s) URL.';
  if (b.images !== undefined && (!Array.isArray(b.images) || b.images.some((i: any) => typeof i !== 'string' || !/^https?:\/\//.test(i)))) return 'Images must be http(s) URLs.';
  if (b.includes !== undefined && !Array.isArray(b.includes)) return 'Includes must be a list.';
  return null;
}

async function savePackageExtras(db: D1Database, packageId: number, b: any) {
  if (Array.isArray(b.images)) {
    await db.prepare('DELETE FROM package_images WHERE package_id=?').bind(packageId).run();
    for (let i = 0; i < Math.min(b.images.length, 10); i++)
      await db.prepare('INSERT INTO package_images (package_id,url,alt,sort_order) VALUES (?,?,?,?)').bind(packageId, b.images[i], b.title || '', i).run();
  }
  if (Array.isArray(b.includes)) {
    await db.prepare('DELETE FROM package_includes WHERE package_id=?').bind(packageId).run();
    for (const item of b.includes.slice(0, 20)) if (str(item, 1, 120))
      await db.prepare('INSERT OR IGNORE INTO package_includes (package_id,item) VALUES (?,?)').bind(packageId, item.trim()).run();
  }
}

/* ---------- admin ---------- */
app.get('/api/admin/stats', requireAdmin, async (c) => {
  const stats: any = await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM destinations) AS destinations,
    (SELECT COUNT(*) FROM packages) AS packages,
    (SELECT COUNT(*) FROM bookings) AS bookings,
    (SELECT COUNT(*) FROM bookings WHERE status='pending') AS pending_bookings,
    (SELECT COALESCE(SUM(total_price),0) FROM bookings WHERE status IN ('confirmed','completed')) AS revenue,
    (SELECT COUNT(*) FROM reviews) AS reviews,
    (SELECT COUNT(*) FROM inquiries WHERE status='new') AS new_inquiries,
    (SELECT COUNT(*) FROM wishlist) AS wishlist`).first();
  const recent = await c.env.DB.prepare(`SELECT a.*, u.name AS user_name FROM activity_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 10`).all();
  const byCategory = await c.env.DB.prepare('SELECT category, COUNT(*) AS n FROM packages GROUP BY category ORDER BY n DESC').all();
  const recentBookings = await c.env.DB.prepare(`${BOOKING_SELECT} ORDER BY b.created_at DESC LIMIT 5`).all();
  return c.json({ stats, recent: recent.results, by_category: byCategory.results, recent_bookings: recentBookings.results });
});

/* admin destinations CRUD */
app.get('/api/admin/destinations', requireAdmin, async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 10, 50);
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(d.name LIKE ? OR d.country LIKE ?)'); binds.push(`%${q.search}%`, `%${q.search}%`); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM destinations d WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`SELECT d.*, (SELECT COUNT(*) FROM packages WHERE destination_id=d.id) AS package_count
    FROM destinations d WHERE ${whereSql} ORDER BY d.created_at DESC LIMIT ? OFFSET ?`).bind(...binds, limit, (page - 1) * limit).all();
  const data = (rows.results as any[]).map((r) => ({ ...r, featured: !!r.featured, is_active: !!r.is_active }));
  return c.json(paged(data, page, limit, totalRow.n));
});

app.post('/api/admin/destinations', requireAdmin, async (c) => {
  const b = await body(c);
  const err = validateDestination(b);
  if (err) return c.json({ error: err }, 400);
  const slug = await uniqueSlug(c.env.DB, 'destinations', b.name);
  const res = await c.env.DB.prepare(`INSERT INTO destinations
    (slug,name,country,region,tagline,description,image_url,best_season,avg_temp,language,currency,featured,is_active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(slug, b.name.trim(), b.country.trim(), (b.region || '').trim(), (b.tagline || '').trim(), (b.description || '').trim(),
      (b.image_url || '').trim(), (b.best_season || '').trim(), (b.avg_temp || '').trim(), (b.language || '').trim(),
      (b.currency || '').trim(), b.featured ? 1 : 0, b.is_active === false ? 0 : 1).run();
  const id = Number(res.meta.last_row_id);
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'destination.create', 'destination', id);
  return c.json({ id, slug, message: 'Destination created.' }, 201);
});

app.put('/api/admin/destinations/:id', requireAdmin, async (c) => {
  const id = +c.req.param('id');
  const row: any = await c.env.DB.prepare('SELECT * FROM destinations WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'Destination not found.' }, 404);
  const b = await body(c);
  const merged = { ...row, ...b, featured: b.featured === undefined ? !!row.featured : b.featured, is_active: b.is_active === undefined ? !!row.is_active : b.is_active };
  const err = validateDestination(merged);
  if (err) return c.json({ error: err }, 400);
  await c.env.DB.prepare(`UPDATE destinations SET name=?,country=?,region=?,tagline=?,description=?,image_url=?,best_season=?,
    avg_temp=?,language=?,currency=?,featured=?,is_active=?,updated_at=datetime('now') WHERE id=?`)
    .bind(merged.name.trim(), merged.country.trim(), (merged.region || '').trim(), (merged.tagline || '').trim(),
      (merged.description || '').trim(), (merged.image_url || '').trim(), (merged.best_season || '').trim(),
      (merged.avg_temp || '').trim(), (merged.language || '').trim(), (merged.currency || '').trim(),
      merged.featured ? 1 : 0, merged.is_active ? 1 : 0, id).run();
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'destination.update', 'destination', id);
  return c.json({ ok: true, message: 'Destination updated.' });
});

app.delete('/api/admin/destinations/:id', requireAdmin, async (c) => {
  const id = +c.req.param('id');
  const res = await c.env.DB.prepare('DELETE FROM destinations WHERE id=?').bind(id).run();
  if (!res.meta.changes) return c.json({ error: 'Destination not found.' }, 404);
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'destination.delete', 'destination', id);
  return c.json({ ok: true, message: 'Destination deleted (its packages were removed too).' });
});

/* admin packages CRUD */
app.get('/api/admin/packages', requireAdmin, async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 10, 50);
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(p.title LIKE ? OR d.name LIKE ?)'); binds.push(`%${q.search}%`, `%${q.search}%`); }
  if (q.category && CATEGORIES.includes(q.category)) { where.push('p.category=?'); binds.push(q.category); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM packages p JOIN destinations d ON d.id=p.destination_id WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`${PKG_SELECT} WHERE ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json(paged(await attachPackageExtras(c.env.DB, rows.results as any[]), page, limit, totalRow.n));
});

app.post('/api/admin/packages', requireAdmin, async (c) => {
  const b = await body(c);
  const err = validatePackage(b);
  if (err) return c.json({ error: err }, 400);
  const dest = await c.env.DB.prepare('SELECT id FROM destinations WHERE id=?').bind(+b.destination_id).first();
  if (!dest) return c.json({ error: 'Destination not found.' }, 404);
  const slug = await uniqueSlug(c.env.DB, 'packages', b.title);
  const res = await c.env.DB.prepare(`INSERT INTO packages
    (slug,destination_id,title,description,category,price_per_person,duration_days,duration_nights,group_size,start_location,image_url,featured,is_active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(slug, +b.destination_id, b.title.trim(), (b.description || '').trim(), b.category, Math.round(+b.price_per_person),
      +b.duration_days, +(b.duration_nights ?? Math.max(0, +b.duration_days - 1)), +(b.group_size ?? 12),
      (b.start_location || '').trim(), (b.image_url || (Array.isArray(b.images) ? b.images[0] : '') || '').trim(),
      b.featured ? 1 : 0, b.is_active === false ? 0 : 1).run();
  const id = Number(res.meta.last_row_id);
  await savePackageExtras(c.env.DB, id, b);
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'package.create', 'package', id);
  return c.json({ id, slug, message: 'Tour package created.' }, 201);
});

app.put('/api/admin/packages/:id', requireAdmin, async (c) => {
  const id = +c.req.param('id');
  const row: any = await c.env.DB.prepare('SELECT * FROM packages WHERE id=?').bind(id).first();
  if (!row) return c.json({ error: 'Tour package not found.' }, 404);
  const b = await body(c);
  const merged = { ...row, ...b, featured: b.featured === undefined ? !!row.featured : b.featured, is_active: b.is_active === undefined ? !!row.is_active : b.is_active };
  const err = validatePackage(merged);
  if (err) return c.json({ error: err }, 400);
  await c.env.DB.prepare(`UPDATE packages SET destination_id=?,title=?,description=?,category=?,price_per_person=?,duration_days=?,
    duration_nights=?,group_size=?,start_location=?,image_url=?,featured=?,is_active=?,updated_at=datetime('now') WHERE id=?`)
    .bind(+merged.destination_id, merged.title.trim(), (merged.description || '').trim(), merged.category,
      Math.round(+merged.price_per_person), +merged.duration_days, +merged.duration_nights, +merged.group_size,
      (merged.start_location || '').trim(), (merged.image_url || '').trim(),
      merged.featured ? 1 : 0, merged.is_active ? 1 : 0, id).run();
  await savePackageExtras(c.env.DB, id, b);
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'package.update', 'package', id);
  return c.json({ ok: true, message: 'Tour package updated.' });
});

app.delete('/api/admin/packages/:id', requireAdmin, async (c) => {
  const id = +c.req.param('id');
  const res = await c.env.DB.prepare('DELETE FROM packages WHERE id=?').bind(id).run();
  if (!res.meta.changes) return c.json({ error: 'Tour package not found.' }, 404);
  await log(c.env.DB, (c.get('user') as AuthUser).id, 'package.delete', 'package', id);
  return c.json({ ok: true, message: 'Tour package deleted.' });
});

/* admin bookings */
app.get('/api/admin/bookings', requireAdmin, async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 10, 50);
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(b.booking_ref LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR p.title LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s, s); }
  if (q.status && BOOKING_STATUSES.includes(q.status)) { where.push('b.status=?'); binds.push(q.status); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM bookings b JOIN packages p ON p.id=b.package_id JOIN users u ON u.id=b.user_id WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`${BOOKING_SELECT} WHERE ${whereSql} ORDER BY b.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json(paged(rows.results as any[], page, limit, totalRow.n));
});

app.patch('/api/admin/bookings/:id/status', requireAdmin, async (c) => {
  const b = await body(c);
  if (!BOOKING_STATUSES.includes(b.status)) return c.json({ error: 'Invalid booking status.' }, 400);
  const id = +c.req.param('id');
  const res = await c.env.DB.prepare("UPDATE bookings SET status=?,updated_at=datetime('now') WHERE id=?").bind(b.status, id).run();
  if (!res.meta.changes) return c.json({ error: 'Booking not found.' }, 404);
  await log(c.env.DB, (c.get('user') as AuthUser).id, `booking.${b.status}`, 'booking', id);
  return c.json({ ok: true, status: b.status, message: `Booking marked ${b.status}.` });
});

app.delete('/api/admin/bookings/:id', requireAdmin, async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM bookings WHERE id=?').bind(+c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Booking not found.' }, 404);
  return c.json({ ok: true, message: 'Booking deleted.' });
});

/* admin inquiries */
app.get('/api/admin/inquiries', requireAdmin, async (c) => {
  const q = c.req.query();
  const { page, limit } = pageParams(q, 10, 50);
  const where: string[] = ['1=1']; const binds: any[] = [];
  if (q.search) { where.push('(i.name LIKE ? OR i.email LIKE ? OR i.message LIKE ?)'); const s = `%${q.search}%`; binds.push(s, s, s); }
  if (q.status) { where.push('i.status=?'); binds.push(q.status); }
  const whereSql = where.join(' AND ');
  const totalRow: any = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM inquiries i WHERE ${whereSql}`).bind(...binds).first();
  const rows = await c.env.DB.prepare(`SELECT i.*, p.title AS package_title, p.slug AS package_slug FROM inquiries i
    LEFT JOIN packages p ON p.id=i.package_id WHERE ${whereSql} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit).all();
  return c.json(paged(rows.results as any[], page, limit, totalRow.n));
});

app.patch('/api/admin/inquiries/:id', requireAdmin, async (c) => {
  const b = await body(c);
  if (!['new', 'contacted', 'closed'].includes(b.status)) return c.json({ error: 'Invalid status.' }, 400);
  const res = await c.env.DB.prepare('UPDATE inquiries SET status=? WHERE id=?').bind(b.status, +c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Inquiry not found.' }, 404);
  return c.json({ ok: true, message: 'Inquiry updated.' });
});

app.delete('/api/admin/inquiries/:id', requireAdmin, async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM inquiries WHERE id=?').bind(+c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Inquiry not found.' }, 404);
  return c.json({ ok: true, message: 'Inquiry deleted.' });
});

app.notFound((c) => c.json({ error: 'Not found.' }, 404));
app.onError((err, c) => { console.error(err); return c.json({ error: 'Internal server error.' }, 500); });

export default app;
