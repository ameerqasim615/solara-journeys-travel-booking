import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin, Clock, Users, CheckCircle2, CalendarDays, Star, Send, ShieldCheck } from 'lucide-react';
import { api, type TourPackage } from '../lib/api';
import { formatDate, imgFallback, money, titleCase } from '../lib/format';
import { useApp } from '../context/AppContext';
import { EmptyState, PackageCard, Spinner, Stars, WishlistButton } from '../components/ui';

export default function PackageDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, toast } = useApp();
  const [pkg, setPkg] = useState<TourPackage | null>(null);
  const [error, setError] = useState('');
  const [activeImg, setActiveImg] = useState(0);

  const [travelDate, setTravelDate] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [requests, setRequests] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookedRef, setBookedRef] = useState('');

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const load = () => api<{ data: TourPackage }>(`/api/packages/${slug}`)
    .then((r) => { setPkg(r.data); document.title = `${r.data.title} — Solara Journeys`; })
    .catch((e) => setError(e.message));

  useEffect(() => { load(); return () => { document.title = 'Solara Journeys — Travel & Tour Booking Platform'; }; }, [slug]);
  useEffect(() => { if (user) { setContactName(user.name); setContactEmail(user.email); } }, [user]);

  if (error) return (
    <main className="mx-auto max-w-3xl px-4 pt-36">
      <EmptyState title="Tour not found" text={error} action={<Link to="/packages" className="btn-primary">Browse tour packages</Link>} />
    </main>
  );
  if (!pkg) return <main className="pt-28"><Spinner label="Loading tour…" /></main>;

  const total = pkg.price_per_person * travelers;
  const minDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { toast('Log in to book this tour.', 'error'); navigate('/login', { state: { from: `/packages/${pkg.slug}` } }); return; }
    setBooking(true);
    try {
      const r = await api<{ booking_ref: string; message: string }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          package_id: pkg.id, travel_date: travelDate, travelers,
          contact_name: contactName, contact_email: contactEmail,
          contact_phone: contactPhone || undefined, special_requests: requests,
        }),
      });
      setBookedRef(r.booking_ref);
      toast(r.message);
    } catch (err: any) { toast(err.message, 'error'); } finally { setBooking(false); }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { toast('Log in to write a review.', 'error'); navigate('/login'); return; }
    setReviewing(true);
    try {
      const r = await api<{ message: string }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ package_id: pkg.id, rating, title: reviewTitle, comment }),
      });
      toast(r.message);
      setComment(''); setReviewTitle(''); setRating(5);
      await load();
    } catch (err: any) { toast(err.message, 'error'); } finally { setReviewing(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-28 sm:px-6">
      <nav className="text-sm font-medium text-plum/55" aria-label="Breadcrumb">
        <Link to="/packages" className="hover:text-coral2">Tour packages</Link>
        <span className="mx-2">/</span>
        {pkg.destination_slug && <><Link to={`/destinations/${pkg.destination_slug}`} className="hover:text-coral2">{pkg.destination_name}</Link><span className="mx-2">/</span></>}
        <span className="text-plum">{pkg.title}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-[0.2em] text-coral2">
            <MapPin className="h-4 w-4" /> {pkg.destination_name}, {pkg.destination_country} · {titleCase(pkg.category)}
          </p>
          <h1 className="mt-2 max-w-3xl font-display text-5xl leading-tight">{pkg.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-plum/65">
            {pkg.avg_rating ? <span className="flex items-center gap-2"><Stars rating={pkg.avg_rating} /><b className="text-plum">{pkg.avg_rating}</b> ({pkg.review_count} reviews)</span> : <span>No reviews yet</span>}
            <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-coral" /> {pkg.duration_days} days / {pkg.duration_nights} nights</span>
            <span className="flex items-center gap-1"><Users className="h-4 w-4 text-coral" /> Group up to {pkg.group_size}</span>
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4 text-coral" /> Starts in {pkg.start_location}</span>
          </div>
        </div>
        <WishlistButton pkg={pkg} className="!h-12 !w-12 border border-plum/10" />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-sunset via-coral to-plum2">
            <img src={pkg.images[activeImg]?.url || pkg.image_url} alt={pkg.images[activeImg]?.alt || pkg.title}
              onError={imgFallback} className="h-[420px] w-full object-cover" />
          </div>
          {pkg.images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {pkg.images.map((img, i) => (
                <button key={i} onClick={() => setActiveImg(i)} aria-label={`View photo ${i + 1}`}
                  className={`h-20 w-28 overflow-hidden rounded-2xl ring-2 transition ${i === activeImg ? 'ring-coral' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                  <img src={img.url} alt="" onError={imgFallback} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <h2 className="mt-12 font-display text-3xl">About this tour</h2>
          <p className="mt-3 leading-relaxed text-plum/75">{pkg.description}</p>

          <h2 className="mt-10 font-display text-3xl">What's included</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {pkg.includes.map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-2xl bg-white p-4 text-sm font-medium shadow-sm">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lagoon" /> {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-sm text-plum/60">
            <ShieldCheck className="h-4 w-4 text-lagoon" /> Free cancellation while your booking is pending. No payment taken today — we confirm seats first.
          </p>

          <h2 className="mt-14 font-display text-3xl">Traveler reviews {pkg.avg_rating ? `· ${pkg.avg_rating}★` : ''}</h2>
          {pkg.reviews && pkg.reviews.length > 0 ? (
            <div className="mt-5 space-y-4">
              {pkg.reviews.map((r) => (
                <article key={r.id} className="card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars rating={r.rating} />
                    <span className="text-xs font-bold text-plum/50">{formatDate(r.created_at)}</span>
                  </div>
                  {r.title && <h3 className="mt-2 font-display text-xl">{r.title}</h3>}
                  <p className="mt-1.5 text-sm leading-relaxed text-plum/70">{r.comment}</p>
                  <p className="mt-3 text-xs font-bold text-plum/55">— {r.reviewer_name}</p>
                </article>
              ))}
            </div>
          ) : <p className="mt-3 text-plum/60">No reviews yet. Traveled with us? Share your story below.</p>}

          <form onSubmit={submitReview} className="card mt-8 p-6" aria-label="Write a review">
            <h3 className="font-display text-2xl">Write a review</h3>
            <div className="mt-4 flex items-center gap-1" role="radiogroup" aria-label="Your rating">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} star${i > 1 ? 's' : ''}`} aria-checked={rating === i} role="radio">
                  <Star className={`h-8 w-8 transition ${i <= rating ? 'fill-gold text-gold' : 'text-plum/25 hover:text-gold'}`} />
                </button>
              ))}
              <span className="ml-2 text-sm font-bold">{rating}/5</span>
            </div>
            <div className="mt-4 grid gap-4">
              <div>
                <label className="label" htmlFor="rev-title">Headline (optional)</label>
                <input id="rev-title" className="input" placeholder="Sunsets like paintings" value={reviewTitle} onChange={(e) => setReviewTitle(e.target.value)} maxLength={120} />
              </div>
              <div>
                <label className="label" htmlFor="rev-comment">Your review</label>
                <textarea id="rev-comment" className="input" rows={4} required minLength={5} maxLength={2000}
                  placeholder="What made this trip special? Tips for future travelers?" value={comment} onChange={(e) => setComment(e.target.value)} />
              </div>
            </div>
            <button className="btn-dark mt-5" disabled={reviewing} type="submit">
              <Send className="h-4 w-4" /> {reviewing ? 'Posting…' : user ? 'Post review' : 'Log in to review'}
            </button>
          </form>
        </div>

        {/* Booking card */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="sunset-grad px-6 py-5 text-white">
              <p><span className="font-display text-4xl">{money(pkg.price_per_person)}</span> <span className="text-sm font-medium text-white/85">per person</span></p>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">{pkg.duration_days} days · {pkg.duration_nights} nights · max {pkg.group_size} travelers</p>
            </div>
            {bookedRef ? (
              <div className="p-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-lagoon" />
                <h3 className="mt-3 font-display text-2xl">Booking received!</h3>
                <p className="mt-2 text-sm text-plum/65">Reference <b className="text-plum">{bookedRef}</b>. Our team will confirm your seats shortly — track it in your dashboard.</p>
                <Link to="/dashboard" className="btn-primary mt-5 w-full">View my trips</Link>
              </div>
            ) : (
              <form onSubmit={submitBooking} className="space-y-4 p-6" aria-label="Book this tour">
                <div>
                  <label className="label" htmlFor="bk-date">Travel date</label>
                  <div className="relative">
                    <CalendarDays className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-plum/40" />
                    <input id="bk-date" type="date" required min={minDate} className="input !pl-11" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="bk-travelers">Travelers</label>
                  <select id="bk-travelers" className="input" value={travelers} onChange={(e) => setTravelers(+e.target.value)}>
                    {Array.from({ length: Math.min(pkg.group_size, 30) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n} traveler{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="bk-name">Lead traveler name</label>
                  <input id="bk-name" className="input" required minLength={2} value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Your full name" />
                </div>
                <div>
                  <label className="label" htmlFor="bk-email">Contact email</label>
                  <input id="bk-email" type="email" className="input" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="you@example.com" />
                </div>
                <div>
                  <label className="label" htmlFor="bk-phone">Phone (optional)</label>
                  <input id="bk-phone" className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+92 300 0000000" />
                </div>
                <div>
                  <label className="label" htmlFor="bk-req">Special requests (optional)</label>
                  <textarea id="bk-req" className="input" rows={2} maxLength={1000} value={requests} onChange={(e) => setRequests(e.target.value)} placeholder="Anniversary, dietary needs, window seats…" />
                </div>
                <dl className="space-y-1.5 rounded-2xl bg-peach/60 p-4 text-sm">
                  <div className="flex justify-between"><dt>{money(pkg.price_per_person)} × {travelers} traveler{travelers > 1 ? 's' : ''}</dt><dd className="font-bold">{money(total)}</dd></div>
                  <div className="flex justify-between text-plum/60"><dt>Taxes & fees</dt><dd>Included</dd></div>
                  <div className="flex justify-between border-t border-plum/10 pt-2 text-base"><dt className="font-bold">Total</dt><dd className="font-display text-2xl">{money(total)}</dd></div>
                </dl>
                <button className="btn-primary w-full !py-3.5 text-base" disabled={booking} type="submit">
                  {booking ? 'Booking…' : user ? 'Book this tour' : 'Log in to book'}
                </button>
                <p className="text-center text-xs text-plum/55">No payment today. We confirm availability first.</p>
              </form>
            )}
          </div>
          <p className="mt-4 text-center text-sm text-plum/60">
            Questions first? <Link to={`/contact?package=${pkg.id}`} className="font-bold text-coral2 underline underline-offset-2">Ask about this tour</Link>
          </p>
        </aside>
      </div>

      {pkg.similar && pkg.similar.length > 0 && (
        <>
          <h2 className="mt-20 font-display text-4xl">You may also love</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pkg.similar.map((p) => <PackageCard key={p.id} pkg={p} />)}
          </div>
        </>
      )}
    </main>
  );
}
