import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, Heart, Star, Wallet, Plane, XCircle, Trash2 } from 'lucide-react';
import { api, type Booking, type Review, type TourPackage } from '../lib/api';
import { formatDate, imgFallback, money } from '../lib/format';
import { useApp } from '../context/AppContext';
import { EmptyState, PackageCard, Spinner, Stars, StatusBadge } from '../components/ui';

type Tab = 'bookings' | 'wishlist' | 'reviews';

export default function Dashboard() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<Tab>('bookings');
  const [stats, setStats] = useState<any>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [wishlist, setWishlist] = useState<TourPackage[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, b, w, r] = await Promise.all([
        api<{ stats: any }>('/api/me/dashboard'),
        api<{ data: Booking[] }>('/api/me/bookings'),
        api<{ data: TourPackage[] }>('/api/me/wishlist'),
        api<{ data: Review[] }>('/api/me/reviews'),
      ]);
      setStats(s.stats); setBookings(b.data); setWishlist(w.data); setReviews(r.data);
    } catch (e: any) { toast(e.message, 'error'); } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const cancelBooking = async (b: Booking) => {
    try {
      const r = await api<{ message: string }>(`/api/bookings/${b.id}/cancel`, { method: 'POST' });
      toast(r.message); setConfirmCancel(null); await load();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const deleteReview = async (r: Review) => {
    try {
      const res = await api<{ message: string }>(`/api/reviews/${r.id}`, { method: 'DELETE' });
      toast(res.message); await load();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  if (loading) return <main className="pt-28"><Spinner label="Loading your trips…" /></main>;

  const statCards = [
    { icon: CalendarCheck2, label: 'Total bookings', value: stats?.bookings ?? 0 },
    { icon: Plane, label: 'Upcoming trips', value: stats?.upcoming ?? 0 },
    { icon: Heart, label: 'Wishlist tours', value: stats?.wishlist ?? 0 },
    { icon: Wallet, label: 'Trip value booked', value: money(stats?.total_spent ?? 0) },
  ];

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'bookings', label: 'Booking history', count: bookings.length },
    { id: 'wishlist', label: 'Wishlist', count: wishlist.length },
    { id: 'reviews', label: 'My reviews', count: reviews.length },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">Traveler dashboard</p>
      <h1 className="mt-2 font-display text-5xl">Assalam-o-Alaikum, {user?.name.split(' ')[0]}</h1>
      <p className="mt-2 text-plum/65">Your bookings, wishlist and reviews — all in one place. Signed in as {user?.email}.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ icon: Icon, label, value }) => (
          <div key={label} className="card flex items-center gap-4 p-5">
            <span className="sunset-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"><Icon className="h-6 w-6" /></span>
            <span><span className="block font-display text-3xl leading-none">{value}</span><span className="mt-1 block text-xs font-bold uppercase tracking-wide text-plum/55">{label}</span></span>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-2" role="tablist" aria-label="Dashboard sections">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${tab === t.id ? 'bg-plum text-sand' : 'bg-white text-plum/65 border border-plum/15 hover:text-coral2'}`}>
            {t.label} <span className="opacity-60">({t.count})</span>
          </button>
        ))}
        <Link to="/packages" className="btn-primary ml-auto !py-2.5"><Plane className="h-4 w-4" /> Book a new tour</Link>
      </div>

      <div className="mt-6">
        {tab === 'bookings' && (
          bookings.length === 0 ? (
            <EmptyState title="No bookings yet" text="Your journey history will appear here once you book a tour."
              action={<Link to="/packages" className="btn-primary">Browse tour packages</Link>} />
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => (
                <article key={b.id} className="card flex flex-col gap-4 overflow-hidden sm:flex-row">
                  <img src={b.package_image} alt={b.package_title} onError={imgFallback} className="h-44 w-full object-cover sm:h-auto sm:w-56" />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link to={`/packages/${b.package_slug}`} className="font-display text-2xl leading-snug hover:text-coral2">{b.package_title}</Link>
                        <p className="mt-0.5 text-sm text-plum/60">{b.destination_name}, {b.destination_country} · {b.duration_days} days</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
                      <div><dt className="text-xs font-bold uppercase text-plum/50">Reference</dt><dd className="font-bold">{b.booking_ref}</dd></div>
                      <div><dt className="text-xs font-bold uppercase text-plum/50">Travel date</dt><dd className="font-bold">{formatDate(b.travel_date)}</dd></div>
                      <div><dt className="text-xs font-bold uppercase text-plum/50">Travelers</dt><dd className="font-bold">{b.travelers} × {money(b.price_per_person)}</dd></div>
                      <div><dt className="text-xs font-bold uppercase text-plum/50">Total</dt><dd className="font-display text-xl">{money(b.total_price)}</dd></div>
                    </dl>
                    {b.special_requests && <p className="mt-3 rounded-xl bg-peach/60 px-3.5 py-2.5 text-sm text-plum/70">“{b.special_requests}”</p>}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-plum/50">Booked {formatDate(b.created_at)} · {b.contact_name}</span>
                      {['pending', 'confirmed'].includes(b.status) && (
                        confirmCancel === b.id ? (
                          <span className="ml-auto flex items-center gap-2 text-sm">
                            <span className="font-bold text-red-700">Cancel this booking?</span>
                            <button className="rounded-full bg-red-700 px-4 py-1.5 font-bold text-white" onClick={() => cancelBooking(b)}>Yes, cancel</button>
                            <button className="btn-ghost !px-4 !py-1.5" onClick={() => setConfirmCancel(null)}>Keep trip</button>
                          </span>
                        ) : (
                          <button className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-sm font-bold text-red-700 transition hover:bg-red-100"
                            onClick={() => setConfirmCancel(b.id)}>
                            <XCircle className="h-4 w-4" /> Cancel booking
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        )}

        {tab === 'wishlist' && (
          wishlist.length === 0 ? (
            <EmptyState title="Your wishlist is empty" text="Tap the heart on any tour to save it here for later."
              action={<Link to="/packages" className="btn-primary">Discover tours</Link>} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {wishlist.map((p) => <PackageCard key={p.id} pkg={p} />)}
            </div>
          )
        )}

        {tab === 'reviews' && (
          reviews.length === 0 ? (
            <EmptyState title="No reviews yet" text="After a trip, share your story on the tour page to help fellow travelers."
              action={<Link to="/packages" className="btn-primary">Browse tours</Link>} />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {reviews.map((r) => (
                <article key={r.id} className="card p-6">
                  <div className="flex items-start justify-between gap-2">
                    <Stars rating={r.rating} />
                    <button className="text-plum/40 transition hover:text-red-700" onClick={() => deleteReview(r)} aria-label="Delete review"><Trash2 className="h-5 w-5" /></button>
                  </div>
                  {r.title && <h3 className="mt-2 font-display text-xl">{r.title}</h3>}
                  <p className="mt-1.5 text-sm leading-relaxed text-plum/70">{r.comment}</p>
                  <p className="mt-3 text-xs font-bold text-plum/55">
                    <Link to={`/packages/${r.package_slug}`} className="text-coral2 underline underline-offset-2">{r.package_title}</Link> · {formatDate(r.created_at)}
                  </p>
                </article>
              ))}
            </div>
          )
        )}
      </div>

      <p className="mt-10 flex items-center gap-2 text-sm text-plum/55">
        <Star className="h-4 w-4 fill-gold text-gold" /> Tip: reviews help other travelers choose — and help us keep quality high.
      </p>
    </main>
  );
}
