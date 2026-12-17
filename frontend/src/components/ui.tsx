import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Star, Heart, MapPin, Clock, Users, Loader2, ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import { api, type Destination, type TourPackage } from '../lib/api';
import { money, titleCase, imgFallback } from '../lib/format';
import { useApp } from '../context/AppContext';

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-plum/60">
      <Loader2 className="h-8 w-8 animate-spin text-coral" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <SearchX className="h-10 w-10 text-coral" />
      <h3 className="mt-4 font-display text-2xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-plum/60">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Stars({ rating, size = 'h-4 w-4' }: { rating: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${size} ${i <= Math.round(rating) ? 'fill-gold text-gold' : 'text-plum/25'}`} />
      ))}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800', confirmed: 'bg-emerald-100 text-emerald-800',
    cancelled: 'bg-red-100 text-red-700', completed: 'bg-lagoon/15 text-lagoon',
    new: 'bg-coral/15 text-coral2', contacted: 'bg-amber-100 text-amber-800', closed: 'bg-plum/10 text-plum/60',
  };
  return <span className={`badge ${colors[status] || 'bg-plum/10 text-plum/60'}`}>{titleCase(status)}</span>;
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-ghost !px-3" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <button key={p} onClick={() => onPage(p)}
          className={`h-10 w-10 rounded-full text-sm font-bold transition ${p === page ? 'sunset-grad text-white' : 'bg-white text-plum/70 hover:text-coral2 border border-plum/15'}`}>
          {p}
        </button>
      ))}
      <button className="btn-ghost !px-3" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
    </nav>
  );
}

export function WishlistButton({ pkg, className = '' }: { pkg: TourPackage; className?: string }) {
  const { user, toast } = useApp();
  const navigate = useNavigate();
  const [active, setActive] = useState(!!pkg.in_wishlist);
  const [busy, setBusy] = useState(false);
  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!user) { toast('Log in to save tours to your wishlist.', 'error'); navigate('/login'); return; }
    setBusy(true);
    try {
      const r = await api<{ in_wishlist: boolean; message: string }>(`/api/wishlist/${pkg.id}`, { method: 'POST' });
      setActive(r.in_wishlist); toast(r.message);
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <button onClick={toggle} disabled={busy} aria-label={active ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow backdrop-blur transition hover:scale-105 disabled:opacity-50 ${className}`}>
      <Heart className={`h-5 w-5 ${active ? 'fill-coral text-coral' : 'text-plum/60'}`} />
    </button>
  );
}

export function PackageCard({ pkg }: { pkg: TourPackage }) {
  return (
    <article className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-20px_rgba(51,24,43,0.5)]">
      <div className="relative h-52 overflow-hidden bg-gradient-to-br from-sunset via-coral to-plum2">
        <Link to={`/packages/${pkg.slug}`} aria-label={pkg.title}>
          <img src={pkg.image_url || pkg.images[0]?.url} alt={pkg.title} loading="lazy" onError={imgFallback}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        </Link>
        <span className="badge sunset-grad absolute left-4 top-4 text-white">{titleCase(pkg.category)}</span>
        <WishlistButton pkg={pkg} className="absolute right-4 top-4" />
        <span className="absolute bottom-4 left-4 rounded-full bg-plum/80 px-3 py-1 text-xs font-bold text-sand backdrop-blur">
          {pkg.duration_days} days · {pkg.duration_nights} nights
        </span>
      </div>
      <div className="p-5">
        <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-coral2">
          <MapPin className="h-3.5 w-3.5" /> {pkg.destination_name}, {pkg.destination_country}
        </p>
        <Link to={`/packages/${pkg.slug}`} className="mt-2 block font-display text-[22px] leading-snug hover:text-coral2">{pkg.title}</Link>
        <div className="mt-2 flex items-center gap-2 text-sm text-plum/60">
          {pkg.avg_rating ? <><Stars rating={pkg.avg_rating} /><span className="font-bold text-plum">{pkg.avg_rating}</span><span>({pkg.review_count} reviews)</span></> : <span>New tour — be the first to review</span>}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs font-medium text-plum/55">
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Starts in {pkg.start_location || '—'}</span>
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Max {pkg.group_size}</span>
        </div>
        <div className="mt-4 flex items-end justify-between border-t border-plum/10 pt-4">
          <p><span className="font-display text-2xl text-plum">{money(pkg.price_per_person)}</span> <span className="text-xs text-plum/55">/ person</span></p>
          <Link to={`/packages/${pkg.slug}`} className="btn-primary !px-4 !py-2 text-xs">View tour</Link>
        </div>
      </div>
    </article>
  );
}

export function DestinationCard({ dest, tall = false }: { dest: Destination; tall?: boolean }) {
  return (
    <Link to={`/destinations/${dest.slug}`} className={`group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-plum2 via-coral to-sunset ${tall ? 'h-96' : 'h-72'}`}>
      <img src={dest.image_url} alt={dest.name} loading="lazy" onError={imgFallback}
        className="absolute inset-0 h-full w-full object-cover opacity-90 transition duration-500 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-plum/90 via-plum/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 text-sand">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{dest.country}</p>
        <h3 className="mt-1 font-display text-3xl">{dest.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-sand/85">{dest.tagline}</p>
        <p className="mt-3 text-xs font-bold text-sand/90">
          {dest.package_count ?? 0} tours{dest.from_price ? ` · from ${money(dest.from_price)}` : ''}
        </p>
      </div>
    </Link>
  );
}

export function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">{eyebrow}</p>
      <h2 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">{title}</h2>
      {text && <p className="mt-3 text-plum/65">{text}</p>}
    </div>
  );
}
