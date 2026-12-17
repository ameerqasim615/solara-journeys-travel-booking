import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, CalendarDays, Users, ShieldCheck, BadgeDollarSign, Headset, Star, ArrowRight, Sparkles } from 'lucide-react';
import { api, CATEGORIES, type Destination, type Paged, type TourPackage } from '../lib/api';
import { imgFallback, titleCase } from '../lib/format';
import { DestinationCard, PackageCard, SectionHeading, Spinner } from '../components/ui';

interface Meta { stats: { destinations: number; packages: number; bookings: number; reviews: number; avg_rating: number } }

export default function Home() {
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [packages, setPackages] = useState<TourPackage[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    Promise.all([
      api<Paged<Destination>>('/api/destinations?featured=1&limit=6'),
      api<Paged<TourPackage>>('/api/packages?featured=1&limit=6&sort=rating'),
      api<Meta>('/api/meta'),
    ]).then(([d, p, m]) => { setDestinations(d.data); setPackages(p.data); setMeta(m); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    if (category) p.set('category', category);
    if (maxPrice) p.set('max_price', maxPrice);
    navigate(`/packages?${p.toString()}`);
  };

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden pt-[72px]">
        <div className="relative min-h-[620px] bg-gradient-to-br from-plum via-plum2 to-coral">
          <img src="https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=2000&q=80"
            alt="Traveler overlooking a sunset mountain valley" onError={imgFallback}
            className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-plum/85 via-plum/55 to-plum/10" />
          <div className="relative mx-auto flex max-w-7xl flex-col justify-center px-4 py-20 sm:px-6">
            <p className="rise inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-gold backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Guided tours · Honest pricing
            </p>
            <h1 className="rise mt-5 max-w-3xl font-display text-5xl leading-[1.05] text-white sm:text-7xl">
              Chase the sunset,<br /><span className="sunset-text">we'll plan the rest.</span>
            </h1>
            <p className="rise mt-5 max-w-xl text-lg text-white/85">
              From Hunza's turquoise lakes to Santorini's caldera sunsets — book curated tour packages
              with local guides, transparent per-person prices and real traveler reviews.
            </p>

            <form onSubmit={submitSearch} className="rise mt-9 grid max-w-3xl gap-2 rounded-3xl bg-white p-2 shadow-2xl sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:rounded-full">
              <label className="flex items-center gap-2 rounded-full px-4 py-2">
                <MapPin className="h-5 w-5 shrink-0 text-coral" />
                <span className="sr-only">Destination or keyword</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Where to? Hunza, Bali…"
                  className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-plum/40" />
              </label>
              <label className="flex items-center gap-2 rounded-full px-4 py-2 sm:border-l sm:border-plum/10">
                <CalendarDays className="h-5 w-5 shrink-0 text-coral" />
                <span className="sr-only">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-transparent text-sm font-medium outline-none">
                  <option value="">Any style</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-full px-4 py-2 sm:border-l sm:border-plum/10">
                <Users className="h-5 w-5 shrink-0 text-coral" />
                <span className="sr-only">Max price per person</span>
                <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="w-full bg-transparent text-sm font-medium outline-none">
                  <option value="">Any budget</option>
                  <option value="700">Under $700</option>
                  <option value="1000">Under $1,000</option>
                  <option value="1500">Under $1,500</option>
                  <option value="2000">Under $2,000</option>
                </select>
              </label>
              <button className="btn-primary" type="submit"><Search className="h-4 w-4" /> Search tours</button>
            </form>

            {meta && (
              <dl className="rise mt-10 flex flex-wrap gap-x-10 gap-y-4 text-white">
                {[
                  [`${meta.stats.destinations}+`, 'Destinations'],
                  [`${meta.stats.packages}+`, 'Tour packages'],
                  [`${meta.stats.bookings}+`, 'Trips booked'],
                  [`${meta.stats.avg_rating}★`, 'Average rating'],
                ].map(([v, l]) => (
                  <div key={l}><dt className="sr-only">{l}</dt><dd className="font-display text-3xl">{v}</dd><dd className="text-xs font-bold uppercase tracking-wider text-white/70">{l}</dd></div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-label="Browse by travel style">
        <div className="flex flex-wrap justify-center gap-2.5">
          {CATEGORIES.map((c) => (
            <Link key={c} to={`/packages?category=${c}`}
              className="rounded-full border border-plum/15 bg-white px-5 py-2.5 text-sm font-bold text-plum/75 transition hover:border-coral hover:bg-peach hover:text-coral2">
              {titleCase(c)}
            </Link>
          ))}
        </div>
      </section>

      {loading ? <Spinner label="Loading journeys…" /> : (
        <>
          <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
            <SectionHeading eyebrow="Destinations" title="Places that stay with you"
              text="Handpicked destinations with local experts on the ground, best-season guidance and tours for every pace." />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {destinations.map((d, i) => <DestinationCard key={d.id} dest={d} tall={i === 0} />)}
            </div>
            <div className="mt-10 text-center">
              <Link to="/destinations" className="btn-dark">Explore all destinations <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </section>

          <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
            <SectionHeading eyebrow="Featured tours" title="Traveler favourites"
              text="Our highest-rated guided packages — accommodation, transfers, entry tickets and local guides included." />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {packages.map((p) => <PackageCard key={p.id} pkg={p} />)}
            </div>
            <div className="mt-10 text-center">
              <Link to="/packages" className="btn-primary">Browse all tour packages <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </section>
        </>
      )}

      {/* Why Solara */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <div className="overflow-hidden rounded-[2rem] bg-plum px-6 py-14 text-sand sm:px-12">
          <SectionHeading eyebrow="Why Solara" title="Booked in minutes, remembered for years" />
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { icon: BadgeDollarSign, title: 'Transparent pricing', text: 'Per-person prices with the total calculated live as you choose travelers — no hidden fees at checkout, ever.' },
              { icon: ShieldCheck, title: 'Verified local guides', text: 'Licensed guides, handpicked stays and small groups, with free cancellation on pending bookings.' },
              { icon: Headset, title: '24/7 on-trip support', text: 'Real humans on WhatsApp and phone throughout your journey, plus a personal dashboard for every booking.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl bg-white/5 p-6">
                <span className="sunset-grad flex h-12 w-12 items-center justify-center rounded-2xl text-white"><Icon className="h-6 w-6" /></span>
                <h3 className="mt-4 font-display text-2xl">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sand/75">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-center">
            <span className="inline-flex items-center gap-1 text-sm font-bold text-gold"><Star className="h-4 w-4 fill-gold" /> Rated by real travelers</span>
            <span className="text-sand/50">·</span>
            <Link to="/contact" className="text-sm font-bold text-sand underline decoration-coral decoration-2 underline-offset-4 hover:text-gold">Ask our travel team anything</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
