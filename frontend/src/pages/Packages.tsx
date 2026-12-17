import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { api, qs, CATEGORIES, type Destination, type Paged, type TourPackage } from '../lib/api';
import { titleCase } from '../lib/format';
import { EmptyState, PackageCard, Pagination, Spinner } from '../components/ui';

export default function Packages() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Paged<TourPackage> | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const get = (k: string) => params.get(k) || '';
  const search = get('search'); const destination = get('destination'); const category = get('category');
  const maxPrice = get('max_price'); const minDays = get('min_days'); const maxDays = get('max_days');
  const sort = get('sort') || 'newest';
  const page = parseInt(get('page') || '1', 10) || 1;
  const [input, setInput] = useState(search);

  useEffect(() => { api<Paged<Destination>>('/api/destinations?limit=24').then((r) => setDestinations(r.data)).catch(() => {}); }, []);

  useEffect(() => {
    setLoading(true);
    api<Paged<TourPackage>>(`/api/packages${qs({ search, destination, category, max_price: maxPrice, min_days: minDays, max_days: maxDays, sort, page, limit: 9 })}`)
      .then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [search, destination, category, maxPrice, minDays, maxDays, sort, page]);

  const update = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    if (!('page' in patch)) p.delete('page');
    setParams(p);
  };
  const activeFilters = [destination, category, maxPrice, minDays, maxDays].filter(Boolean).length;

  const filterPanel = (
    <div className="space-y-5">
      <div>
        <label className="label" htmlFor="f-dest">Destination</label>
        <select id="f-dest" className="input" value={destination} onChange={(e) => update({ destination: e.target.value })}>
          <option value="">All destinations</option>
          {destinations.map((d) => <option key={d.id} value={d.slug}>{d.name}, {d.country}</option>)}
        </select>
      </div>
      <div>
        <span className="label">Travel style</span>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => update({ category: '' })}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${!category ? 'sunset-grad text-white' : 'bg-peach text-plum/70 hover:text-coral2'}`}>All</button>
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => update({ category: category === c ? '' : c })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${category === c ? 'sunset-grad text-white' : 'bg-peach text-plum/70 hover:text-coral2'}`}>
              {titleCase(c)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-price">Max price per person</label>
        <select id="f-price" className="input" value={maxPrice} onChange={(e) => update({ max_price: e.target.value })}>
          <option value="">Any budget</option>
          <option value="700">Under $700</option>
          <option value="1000">Under $1,000</option>
          <option value="1500">Under $1,500</option>
          <option value="2000">Under $2,000</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="f-min-days">Min days</label>
          <input id="f-min-days" type="number" min={1} max={60} className="input" placeholder="1" value={minDays}
            onChange={(e) => update({ min_days: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="f-max-days">Max days</label>
          <input id="f-max-days" type="number" min={1} max={60} className="input" placeholder="14" value={maxDays}
            onChange={(e) => update({ max_days: e.target.value })} />
        </div>
      </div>
      {activeFilters > 0 && (
        <button className="btn-ghost w-full" onClick={() => { setParams(new URLSearchParams(search ? { search } : {})); }}>
          <X className="h-4 w-4" /> Clear {activeFilters} filter{activeFilters > 1 ? 's' : ''}
        </button>
      )}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">Tour packages</p>
      <h1 className="mt-2 font-display text-5xl">Find your next journey</h1>
      <p className="mt-3 max-w-2xl text-plum/65">Filter by destination, budget, duration and travel style. Every price is per person, with the total shown before you book.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="card sticky top-24 p-6">
            <h2 className="mb-5 flex items-center gap-2 font-display text-xl"><SlidersHorizontal className="h-5 w-5 text-coral" /> Filters</h2>
            {filterPanel}
          </div>
        </aside>

        <div>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); update({ search: input }); }}>
            <label className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-plum/40" />
              <span className="sr-only">Search tours</span>
              <input className="input !pl-12" placeholder="Search tours — e.g. Hunza, surf, balloon…" value={input} onChange={(e) => setInput(e.target.value)} />
            </label>
            <label>
              <span className="sr-only">Sort tours</span>
              <select className="input sm:w-52" value={sort} onChange={(e) => update({ sort: e.target.value })}>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
                <option value="duration_asc">Duration: Shortest</option>
                <option value="duration_desc">Duration: Longest</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
            <button className="btn-primary" type="submit">Search</button>
            <button type="button" className="btn-ghost lg:hidden" onClick={() => setShowFilters(!showFilters)}>
              <SlidersHorizontal className="h-4 w-4" /> Filters{activeFilters ? ` (${activeFilters})` : ''}
            </button>
          </form>
          {showFilters && <div className="card mt-4 p-6 lg:hidden">{filterPanel}</div>}

          {loading ? <Spinner label="Finding tours…" /> : error ? (
            <div className="mt-10"><EmptyState title="Something went wrong" text={error} /></div>
          ) : data && data.data.length === 0 ? (
            <div className="mt-10"><EmptyState title="No tours match those filters" text="Try widening your budget or duration — or tell us your dream trip and we will build it."
              action={<Link to="/contact" className="btn-primary">Request a custom tour</Link>} /></div>
          ) : data && (
            <>
              <p className="mt-6 text-sm font-medium text-plum/60">{data.total} tour{data.total === 1 ? '' : 's'} found</p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.data.map((p) => <PackageCard key={p.id} pkg={p} />)}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
