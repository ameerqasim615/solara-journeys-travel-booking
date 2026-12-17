import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarRange, ThermometerSun, Languages, Coins, MapPin, ArrowLeft } from 'lucide-react';
import { api, type Destination } from '../lib/api';
import { formatDate, imgFallback } from '../lib/format';
import { EmptyState, PackageCard, Spinner, Stars } from '../components/ui';

export default function DestinationDetail() {
  const { slug } = useParams();
  const [dest, setDest] = useState<Destination | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ data: Destination }>(`/api/destinations/${slug}`)
      .then((r) => { setDest(r.data); document.title = `${r.data.name}, ${r.data.country} — Solara Journeys`; })
      .catch((e) => setError(e.message));
    return () => { document.title = 'Solara Journeys — Travel & Tour Booking Platform'; };
  }, [slug]);

  if (error) return (
    <main className="mx-auto max-w-3xl px-4 pt-36">
      <EmptyState title="Destination not found" text={error} action={<Link to="/destinations" className="btn-primary">Browse destinations</Link>} />
    </main>
  );
  if (!dest) return <main className="pt-28"><Spinner label="Loading destination…" /></main>;

  const facts = [
    { icon: CalendarRange, label: 'Best season', value: dest.best_season || 'Year-round' },
    { icon: ThermometerSun, label: 'Average temp', value: dest.avg_temp || '—' },
    { icon: Languages, label: 'Language', value: dest.language || '—' },
    { icon: Coins, label: 'Currency', value: dest.currency || '—' },
  ];

  return (
    <main className="pt-[72px]">
      <section className="relative min-h-[440px] bg-gradient-to-br from-plum via-plum2 to-coral">
        <img src={dest.image_url} alt={dest.name} onError={imgFallback} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-plum/90 via-plum/35 to-transparent" />
        <div className="relative mx-auto flex min-h-[440px] max-w-7xl flex-col justify-end px-4 pb-12 pt-24 sm:px-6">
          <Link to="/destinations" className="mb-auto inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white backdrop-blur hover:bg-white/25">
            <ArrowLeft className="h-4 w-4" /> All destinations
          </Link>
          <p className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-[0.25em] text-gold">
            <MapPin className="h-4 w-4" /> {dest.region ? `${dest.region} · ` : ''}{dest.country}
          </p>
          <h1 className="mt-2 font-display text-6xl text-white">{dest.name}</h1>
          <p className="mt-2 max-w-2xl text-lg text-white/85">{dest.tagline}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
          <div>
            <h2 className="font-display text-3xl">About {dest.name}</h2>
            <p className="mt-3 leading-relaxed text-plum/75">{dest.description}</p>
          </div>
          <aside className="card h-fit p-6" aria-label="Destination facts">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-coral2">Good to know</h3>
            <ul className="mt-4 space-y-4">
              {facts.map(({ icon: Icon, label, value }) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-peach text-coral2"><Icon className="h-5 w-5" /></span>
                  <span><span className="block text-xs font-bold uppercase tracking-wide text-plum/50">{label}</span><span className="font-bold">{value}</span></span>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        <h2 className="mt-16 font-display text-4xl">Tours in {dest.name}</h2>
        {dest.packages && dest.packages.length > 0 ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {dest.packages.map((p) => <PackageCard key={p.id} pkg={p} />)}
          </div>
        ) : (
          <div className="mt-6"><EmptyState title="Tours coming soon" text={`We are crafting ${dest.name} itineraries right now. Contact us for a custom trip.`}
            action={<Link to="/contact" className="btn-primary">Plan a custom trip</Link>} /></div>
        )}

        {dest.reviews && dest.reviews.length > 0 && (
          <>
            <h2 className="mt-16 font-display text-4xl">Traveler stories</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {dest.reviews.map((r) => (
                <figure key={r.id} className="card p-6">
                  <Stars rating={r.rating} />
                  {r.title && <figcaption className="mt-3 font-display text-xl">{r.title}</figcaption>}
                  <blockquote className="mt-2 text-sm leading-relaxed text-plum/70">“{r.comment}”</blockquote>
                  <p className="mt-4 text-xs font-bold text-plum/55">{r.reviewer_name} · {r.package_title} · {formatDate(r.created_at)}</p>
                </figure>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
