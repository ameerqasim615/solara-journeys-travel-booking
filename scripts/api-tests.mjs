// Automated API tests for Solara Journeys. Usage: node scripts/api-tests.mjs [baseUrl]
const BASE = process.argv[2] || 'http://127.0.0.1:8787';
let passed = 0, failed = 0;
const results = [];

async function req(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
function check(name, cond, detail = '') {
  if (cond) { passed++; results.push(`PASS ${name}`); }
  else { failed++; results.push(`FAIL ${name} ${detail}`); }
}

const future = new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString().slice(0, 10);
const uniq = Date.now().toString(36);

// Health & meta
let r = await req('GET', '/api/health');
check('health 200 + ok', r.status === 200 && r.data.ok === true, JSON.stringify(r.data));
r = await req('GET', '/api/meta');
check('meta stats destinations>=8 packages>=10', r.data.stats?.destinations >= 8 && r.data.stats?.packages >= 10, JSON.stringify(r.data.stats));

// Destinations list/search/detail
r = await req('GET', '/api/destinations?limit=24');
check('destinations list >=8', r.status === 200 && r.data.total >= 8, `total=${r.data.total}`);
r = await req('GET', '/api/destinations?search=bali');
check('destinations search bali', r.data.data?.some((d) => d.slug === 'bali'));
r = await req('GET', '/api/destinations/hunza-valley');
check('destination detail + packages', r.status === 200 && r.data.data.packages.length >= 2);
r = await req('GET', '/api/destinations/does-not-exist');
check('destination 404', r.status === 404);

// Packages search/filter/sort/pagination
r = await req('GET', '/api/packages?limit=3&page=1');
check('packages pagination page1', r.data.data.length === 3 && r.data.pages >= 3, JSON.stringify({ n: r.data.data?.length, pages: r.data.pages }));
const page1Ids = r.data.data.map((p) => p.id);
r = await req('GET', '/api/packages?limit=3&page=2');
check('packages pagination page2 differs', r.data.data.length === 3 && !r.data.data.some((p) => page1Ids.includes(p.id)));
r = await req('GET', '/api/packages?search=hunza');
check('packages search hunza', r.data.total >= 2 && r.data.data.every((p) => /hunza/i.test(p.title + p.destination_name)));
r = await req('GET', '/api/packages?destination=bali');
check('packages filter destination=bali', r.data.total >= 2 && r.data.data.every((p) => p.destination_slug === 'bali'));
r = await req('GET', '/api/packages?category=beach');
check('packages filter category=beach', r.data.total >= 1 && r.data.data.every((p) => p.category === 'beach'));
r = await req('GET', '/api/packages?max_price=700');
check('packages filter max_price=700', r.data.total >= 1 && r.data.data.every((p) => p.price_per_person <= 700));
r = await req('GET', '/api/packages?min_days=6');
check('packages filter min_days=6', r.data.total >= 1 && r.data.data.every((p) => p.duration_days >= 6));
r = await req('GET', '/api/packages?sort=price_asc&limit=24');
const prices = r.data.data.map((p) => p.price_per_person);
check('packages sort price_asc', prices.every((v, i) => i === 0 || prices[i - 1] <= v || r.data.data[i - 1].featured), prices.join(','));
r = await req('GET', '/api/packages/hunza-highlights-expedition');
check('package detail + images/includes/reviews/similar',
  r.status === 200 && r.data.data.images.length >= 2 && r.data.data.includes.length >= 3 && r.data.data.reviews.length >= 1 && r.data.data.similar.length >= 1);
const hunza = r.data.data;
r = await req('GET', '/api/packages/nope-not-real');
check('package 404', r.status === 404);

// Auth: register, duplicate, validation, login, me
r = await req('POST', '/api/auth/register', { body: { name: 'Test Traveler', email: `test-${uniq}@solara.demo`, password: 'Travel@123' } });
check('register 201 + token', r.status === 201 && !!r.data.token, JSON.stringify(r.data));
const userToken = r.data.token;
r = await req('POST', '/api/auth/register', { body: { name: 'Test Traveler', email: `test-${uniq}@solara.demo`, password: 'Travel@123' } });
check('register duplicate email 409', r.status === 409);
r = await req('POST', '/api/auth/register', { body: { name: 'X', email: 'bad', password: 'short' } });
check('register validation 400', r.status === 400);
r = await req('POST', '/api/auth/login', { body: { email: 'demo@solara.demo', password: 'Demo@123' } });
check('demo customer login', r.status === 200 && r.data.user.role === 'customer');
const demoToken = r.data.token;
r = await req('POST', '/api/auth/login', { body: { email: 'demo@solara.demo', password: 'wrong-password' } });
check('login wrong password 401', r.status === 401);
r = await req('POST', '/api/auth/login', { body: { email: 'admin@solara.demo', password: 'Admin@123' } });
check('demo admin login', r.status === 200 && r.data.user.role === 'admin');
const adminToken = r.data.token;
r = await req('GET', '/api/auth/me', { token: demoToken });
check('auth/me with token', r.status === 200 && r.data.user.email === 'demo@solara.demo');
r = await req('GET', '/api/auth/me');
check('auth/me without token 401', r.status === 401);
r = await req('GET', '/api/me/bookings');
check('protected bookings without token 401', r.status === 401);

// Non-admin 403
r = await req('GET', '/api/admin/stats', { token: demoToken });
check('non-admin admin/stats 403', r.status === 403, `status=${r.status}`);
r = await req('POST', '/api/admin/destinations', { token: demoToken, body: { name: 'Hackistan', country: 'Nowhere' } });
check('non-admin create destination 403', r.status === 403);

// Wishlist toggle
r = await req('POST', `/api/wishlist/${hunza.id}`, { token: userToken });
check('wishlist add', r.status === 200 && r.data.in_wishlist === true, JSON.stringify(r.data));
r = await req('GET', '/api/me/wishlist', { token: userToken });
check('wishlist list contains package', r.data.data.some((p) => p.id === hunza.id));
r = await req('POST', `/api/wishlist/${hunza.id}`, { token: userToken });
check('wishlist toggle off', r.data.in_wishlist === false);
r = await req('POST', `/api/wishlist/${hunza.id}`, { token: userToken });
check('wishlist toggle back on', r.data.in_wishlist === true);

// Booking create + price calc + validation
r = await req('POST', '/api/bookings', {
  token: userToken,
  body: { package_id: hunza.id, travel_date: future, travelers: 3, contact_name: 'Test Traveler', contact_email: `test-${uniq}@solara.demo`, special_requests: 'Window seats please' },
});
check('booking create 201', r.status === 201, JSON.stringify(r.data));
check('booking total = price x travelers', r.data.total_price === hunza.price_per_person * 3, `${r.data.total_price} vs ${hunza.price_per_person * 3}`);
check('booking ref format', /^SOL-/.test(r.data.booking_ref || ''));
const bookingId = r.data.id;
r = await req('POST', '/api/bookings', { token: userToken, body: { package_id: hunza.id, travel_date: '2020-01-01', travelers: 2, contact_name: 'Test Traveler', contact_email: 'a@b.com' } });
check('booking past date 400', r.status === 400);
r = await req('POST', '/api/bookings', { token: userToken, body: { package_id: hunza.id, travel_date: future, travelers: 99, contact_name: 'Test Traveler', contact_email: 'a@b.com' } });
check('booking travelers>group 400', r.status === 400);
r = await req('POST', '/api/bookings', { body: { package_id: hunza.id, travel_date: future, travelers: 2, contact_name: 'Test Traveler', contact_email: 'a@b.com' } });
check('booking without login 401', r.status === 401);

// History + dashboard + cancel
r = await req('GET', '/api/me/bookings', { token: userToken });
check('booking history contains new booking', r.data.data.some((b) => b.id === bookingId && b.status === 'pending'));
r = await req('GET', '/api/me/dashboard', { token: userToken });
check('dashboard stats', r.data.stats.bookings >= 1 && r.data.stats.wishlist >= 1, JSON.stringify(r.data.stats));
r = await req('POST', `/api/bookings/${bookingId}/cancel`, { token: demoToken });
check('cancel someone else booking 403', r.status === 403);
r = await req('POST', `/api/bookings/${bookingId}/cancel`, { token: userToken });
check('cancel own booking', r.status === 200 && r.data.status === 'cancelled');
r = await req('POST', `/api/bookings/${bookingId}/cancel`, { token: userToken });
check('cancel already-cancelled 400', r.status === 400);
r = await req('GET', '/api/me/bookings', { token: demoToken });
check('seeded demo bookings exist', r.data.data.length >= 2, `n=${r.data.data.length}`);

// Reviews
r = await req('POST', '/api/reviews', { token: userToken, body: { package_id: hunza.id, rating: 5, title: 'Automated test review', comment: 'Wonderful trip, highly recommended for mountain lovers.' } });
check('review add 201', r.status === 201, JSON.stringify(r.data));
r = await req('POST', '/api/reviews', { token: userToken, body: { package_id: hunza.id, rating: 4, comment: 'Second review should be blocked.' } });
check('duplicate review 409', r.status === 409);
r = await req('POST', '/api/reviews', { token: demoToken, body: { package_id: hunza.id, rating: 9, comment: 'Invalid rating test comment.' } });
check('review invalid rating 400', r.status === 400);
r = await req('GET', `/api/packages/${hunza.id}/reviews`);
check('reviews list includes new review', r.data.data.some((x) => x.title === 'Automated test review'));

// Inquiry (public)
r = await req('POST', '/api/inquiries', { body: { name: 'Fatima Noor', email: 'fatima@example.com', subject: 'Test inquiry', message: 'Do you run Hunza tours in April for families?' } });
check('inquiry create 201', r.status === 201, JSON.stringify(r.data));
const inquiryId = r.data.id;
r = await req('POST', '/api/inquiries', { body: { name: 'F', email: 'bad', message: 'hi' } });
check('inquiry validation 400', r.status === 400);

// Admin: stats, destination CRUD, package CRUD, booking status, inquiry manage
r = await req('GET', '/api/admin/stats', { token: adminToken });
check('admin stats', r.status === 200 && r.data.stats.packages >= 10 && r.data.stats.revenue > 0, JSON.stringify(r.data.stats));

r = await req('POST', '/api/admin/destinations', {
  token: adminToken,
  body: { name: `Test Valley ${uniq}`, country: 'Pakistan', tagline: 'A test destination', description: 'Created by automated tests.', image_url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1400&q=80', featured: false, is_active: true },
});
check('admin create destination 201', r.status === 201, JSON.stringify(r.data));
const destId = r.data.id; const destSlug = r.data.slug;
r = await req('GET', `/api/destinations/${destSlug}`);
check('created destination is public', r.status === 200);
r = await req('PUT', `/api/admin/destinations/${destId}`, { token: adminToken, body: { tagline: 'Updated tagline' } });
check('admin update destination', r.status === 200);
r = await req('GET', `/api/destinations/${destSlug}`);
check('destination update persisted', r.data.data.tagline === 'Updated tagline');

r = await req('POST', '/api/admin/packages', {
  token: adminToken,
  body: {
    title: `Test Valley Explorer ${uniq}`, destination_id: destId, category: 'adventure',
    price_per_person: 499, duration_days: 3, duration_nights: 2, group_size: 10, start_location: 'Test City',
    description: 'A test package created by automated tests.',
    image_url: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1400&q=80',
    images: ['https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1400&q=80'],
    includes: ['Guide', 'Breakfast'], featured: false, is_active: true,
  },
});
check('admin create package 201', r.status === 201, JSON.stringify(r.data));
const pkgId = r.data.id; const pkgSlug = r.data.slug;
r = await req('GET', `/api/packages/${pkgSlug}`);
check('created package is public with includes', r.status === 200 && r.data.data.includes.includes('Guide'));
r = await req('PUT', `/api/admin/packages/${pkgId}`, { token: adminToken, body: { price_per_person: 549 } });
check('admin update package price', r.status === 200);
r = await req('GET', `/api/packages/${pkgSlug}`);
check('package price update persisted', r.data.data.price_per_person === 549);

// Admin booking status workflow on a fresh booking
r = await req('POST', '/api/bookings', { token: demoToken, body: { package_id: pkgId, travel_date: future, travelers: 2, contact_name: 'Demo Traveler', contact_email: 'demo@solara.demo' } });
check('booking on admin-created package', r.status === 201 && r.data.total_price === 1098, JSON.stringify(r.data));
const adminBookingId = r.data.id;
r = await req('GET', '/api/admin/bookings?status=pending', { token: adminToken });
check('admin bookings filter pending', r.data.data.every((b) => b.status === 'pending') && r.data.data.some((b) => b.id === adminBookingId));
r = await req('PATCH', `/api/admin/bookings/${adminBookingId}/status`, { token: adminToken, body: { status: 'confirmed' } });
check('admin confirm booking', r.status === 200 && r.data.status === 'confirmed');
r = await req('PATCH', `/api/admin/bookings/${adminBookingId}/status`, { token: demoToken, body: { status: 'cancelled' } });
check('non-admin booking status 403', r.status === 403);
r = await req('PATCH', `/api/admin/bookings/${adminBookingId}/status`, { token: adminToken, body: { status: 'bogus' } });
check('admin invalid booking status 400', r.status === 400);

// Admin inquiries manage
r = await req('GET', '/api/admin/inquiries?status=new', { token: adminToken });
check('admin inquiries list new', r.status === 200 && r.data.data.some((i) => i.id === inquiryId));
r = await req('PATCH', `/api/admin/inquiries/${inquiryId}`, { token: adminToken, body: { status: 'contacted' } });
check('admin inquiry status update', r.status === 200);

// Cleanup admin test data (also verifies deletes)
r = await req('DELETE', `/api/admin/packages/${pkgId}`, { token: adminToken });
check('admin delete package', r.status === 200);
r = await req('GET', `/api/packages/${pkgSlug}`);
check('deleted package 404', r.status === 404);
r = await req('DELETE', `/api/admin/destinations/${destId}`, { token: adminToken });
check('admin delete destination', r.status === 200);
r = await req('DELETE', `/api/admin/inquiries/${inquiryId}`, { token: adminToken });
check('admin delete inquiry', r.status === 200);

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total (base: ${BASE})`);
process.exit(failed ? 1 : 0);
