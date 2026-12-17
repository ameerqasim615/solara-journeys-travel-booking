import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, qs, type Destination, type Paged } from '../lib/api';
import { DestinationCard, EmptyState, Pagination, Spinner } from '../components/ui';

export default function Destinations() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Paged<Destination> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'name';
  const page = parseInt(params.get('page') || '1', 10) || 1;
  const [input, setInput] = useState(search);

  useEffect(() => {
    setLoading(true);
    api<Paged<Destination>>(`/api/destinations${qs({ search, sort, page, limit: 9 })}`)
      .then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [search, sort, page]);

  const update = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    if (!('page' in patch)) p.delete('page');
    setParams(p);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">Destinations</p>
      <h1 className="mt-2 font-display text-5xl">Where will the sun set for you?</h1>
      <p className="mt-3 max-w-2xl text-plum/65">Every destination includes best-season guidance, local context and guided tours you can book in minutes.</p>

      <form className="mt-8 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); update({ search: input }); }}>
        <label className="relative flex-1">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-plum/40" />
          <span className="sr-only">Search destinations</span>
          <input className="input !pl-12" placeholder="Search by place or country — e.g. Bali, Greece…" value={input} onChange={(e) => setInput(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">Sort destinations</span>
          <select className="input sm:w-52" value={sort} onChange={(e) => update({ sort: e.target.value })}>
            <option value="name">Sort: Name A–Z</option>
            <option value="packages">Sort: Most tours</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </label>
        <button className="btn-primary" type="submit">Search</button>
      </form>

      {loading ? <Spinner label="Loading destinations…" /> : error ? (
        <div className="mt-10"><EmptyState title="Something went wrong" text={error} /></div>
      ) : data && data.data.length === 0 ? (
        <div className="mt-10"><EmptyState title="No destinations found" text="Try a different search — or ask our team and we will plan it custom." /></div>
      ) : data && (
        <>
          <p className="mt-8 text-sm font-medium text-plum/60">{data.total} destination{data.total === 1 ? '' : 's'} found</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((d) => <DestinationCard key={d.id} dest={d} />)}
          </div>
          <Pagination page={data.page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />
        </>
      )}
    </main>
  );
}
