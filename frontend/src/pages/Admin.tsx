import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard, MapPinned, PackageOpen, CalendarCheck2, Inbox, Plus, Pencil, Trash2, Search,
  Users, Wallet, Star, Heart, X,
} from 'lucide-react';
import { api, qs, CATEGORIES, type Booking, type Destination, type Inquiry, type Paged, type TourPackage } from '../lib/api';
import { formatDate, imgFallback, money, titleCase } from '../lib/format';
import { useApp } from '../context/AppContext';
import { Pagination, Spinner, StatusBadge } from '../components/ui';

type Tab = 'overview' | 'destinations' | 'packages' | 'bookings' | 'inquiries';
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

export default function Admin() {
  const { toast } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const [destinations, setDestinations] = useState<Paged<Destination> | null>(null);
  const [allDestinations, setAllDestinations] = useState<Destination[]>([]);
  const [packages, setPackages] = useState<Paged<TourPackage> | null>(null);
  const [bookings, setBookings] = useState<Paged<Booking> | null>(null);
  const [bookingStatus, setBookingStatus] = useState('');
  const [inquiries, setInquiries] = useState<Paged<Inquiry> | null>(null);
  const [inquiryStatus, setInquiryStatus] = useState('');

  const [destForm, setDestForm] = useState<any>(null);
  const [pkgForm, setPkgForm] = useState<any>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadStats = useCallback(() => {
    api<any>('/api/admin/stats').then(setStats).catch((e) => toast(e.message, 'error'));
  }, [toast]);

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'destinations') setDestinations(await api(`/api/admin/destinations${qs({ search, page, limit: 10 })}`));
      if (tab === 'packages') {
        const [p, d] = await Promise.all([
          api<Paged<TourPackage>>(`/api/admin/packages${qs({ search, page, limit: 10 })}`),
          api<Paged<Destination>>('/api/admin/destinations?limit=50'),
        ]);
        setPackages(p); setAllDestinations(d.data);
      }
      if (tab === 'bookings') setBookings(await api(`/api/admin/bookings${qs({ search, status: bookingStatus, page, limit: 10 })}`));
      if (tab === 'inquiries') setInquiries(await api(`/api/admin/inquiries${qs({ search, status: inquiryStatus, page, limit: 10 })}`));
    } catch (e: any) { toast(e.message, 'error'); } finally { setLoading(false); }
  }, [tab, search, page, bookingStatus, inquiryStatus, toast]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { if (tab !== 'overview') loadTab(); }, [loadTab, tab]);

  const switchTab = (t: Tab) => { setTab(t); setPage(1); setSearch(''); setDestForm(null); setPkgForm(null); setConfirmDelete(null); };
  const refresh = async () => { loadStats(); await loadTab(); };

  /* ---- destination CRUD ---- */
  const saveDestination = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const r = await api<{ message: string }>(destForm.id ? `/api/admin/destinations/${destForm.id}` : '/api/admin/destinations', {
        method: destForm.id ? 'PUT' : 'POST', body: JSON.stringify(destForm),
      });
      toast(r.message); setDestForm(null); await refresh();
    } catch (err: any) { toast(err.message, 'error'); } finally { setSaving(false); }
  };
  const deleteDestination = async (d: Destination) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/destinations/${d.id}`, { method: 'DELETE' });
      toast(r.message); setConfirmDelete(null); await refresh();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  /* ---- package CRUD ---- */
  const openPackageForm = async (p?: TourPackage) => {
    if (!allDestinations.length) {
      const d = await api<Paged<Destination>>('/api/admin/destinations?limit=50').catch(() => null);
      if (d) setAllDestinations(d.data);
    }
    setPkgForm(p ? {
      id: p.id, title: p.title, destination_id: p.destination_id, category: p.category,
      price_per_person: p.price_per_person, duration_days: p.duration_days, duration_nights: p.duration_nights,
      group_size: p.group_size, start_location: p.start_location, description: p.description,
      image_url: p.image_url, images: p.images.map((i) => i.url).join('\n'),
      includes: p.includes.join('\n'), featured: p.featured, is_active: p.is_active,
    } : {
      title: '', destination_id: '', category: 'culture', price_per_person: 799, duration_days: 4,
      duration_nights: 3, group_size: 12, start_location: '', description: '', image_url: '',
      images: '', includes: 'Handpicked accommodation\nDaily breakfast\nLicensed local guide', featured: false, is_active: true,
    });
  };
  const savePackage = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const payload = {
      ...pkgForm,
      destination_id: +pkgForm.destination_id,
      price_per_person: +pkgForm.price_per_person,
      duration_days: +pkgForm.duration_days,
      duration_nights: +pkgForm.duration_nights,
      group_size: +pkgForm.group_size,
      images: String(pkgForm.images || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
      includes: String(pkgForm.includes || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
    };
    if (!payload.image_url && payload.images.length) payload.image_url = payload.images[0];
    try {
      const r = await api<{ message: string }>(pkgForm.id ? `/api/admin/packages/${pkgForm.id}` : '/api/admin/packages', {
        method: pkgForm.id ? 'PUT' : 'POST', body: JSON.stringify(payload),
      });
      toast(r.message); setPkgForm(null); await refresh();
    } catch (err: any) { toast(err.message, 'error'); } finally { setSaving(false); }
  };
  const deletePackage = async (p: TourPackage) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/packages/${p.id}`, { method: 'DELETE' });
      toast(r.message); setConfirmDelete(null); await refresh();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  /* ---- bookings & inquiries ---- */
  const setBookingStatusAction = async (b: Booking, status: string) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/bookings/${b.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast(r.message); await refresh();
    } catch (err: any) { toast(err.message, 'error'); }
  };
  const setInquiryStatusAction = async (i: Inquiry, status: string) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/inquiries/${i.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast(r.message); await refresh();
    } catch (err: any) { toast(err.message, 'error'); }
  };
  const deleteInquiry = async (i: Inquiry) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/inquiries/${i.id}`, { method: 'DELETE' });
      toast(r.message); setConfirmDelete(null); await refresh();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'destinations', label: 'Destinations', icon: MapPinned },
    { id: 'packages', label: 'Packages', icon: PackageOpen },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
    { id: 'inquiries', label: 'Inquiries', icon: Inbox },
  ];

  const searchBar = (placeholder: string, extra?: React.ReactNode) => (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row">
      <label className="relative flex-1">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-plum/40" />
        <span className="sr-only">{placeholder}</span>
        <input className="input !pl-12" placeholder={placeholder} value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </label>
      {extra}
    </div>
  );

  const deleteCell = (key: string, label: string, onDelete: () => void) => (
    confirmDelete === key ? (
      <span className="flex items-center gap-1.5">
        <button className="rounded-full bg-red-700 px-3 py-1 text-xs font-bold text-white" onClick={onDelete}>Delete</button>
        <button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => setConfirmDelete(null)}>Keep</button>
      </span>
    ) : (
      <button className="text-plum/45 transition hover:text-red-700" onClick={() => setConfirmDelete(key)} aria-label={label}><Trash2 className="h-4 w-4" /></button>
    )
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">Admin dashboard</p>
      <h1 className="mt-2 font-display text-5xl">Solara control room</h1>

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => switchTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${tab === id ? 'bg-plum text-sand' : 'border border-plum/15 bg-white text-plum/65 hover:text-coral2'}`}>
            <Icon className="h-4 w-4" /> {label}
            {id === 'bookings' && stats?.stats.pending_bookings > 0 && <span className="rounded-full bg-coral px-2 py-0.5 text-[11px] text-white">{stats.stats.pending_bookings}</span>}
            {id === 'inquiries' && stats?.stats.new_inquiries > 0 && <span className="rounded-full bg-coral px-2 py-0.5 text-[11px] text-white">{stats.stats.new_inquiries}</span>}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {tab === 'overview' && (
          !stats ? <Spinner label="Loading statistics…" /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { icon: Wallet, label: 'Confirmed revenue', value: money(stats.stats.revenue) },
                  { icon: CalendarCheck2, label: 'Bookings', value: `${stats.stats.bookings} (${stats.stats.pending_bookings} pending)` },
                  { icon: PackageOpen, label: 'Tour packages', value: stats.stats.packages },
                  { icon: MapPinned, label: 'Destinations', value: stats.stats.destinations },
                  { icon: Users, label: 'Registered users', value: stats.stats.users },
                  { icon: Star, label: 'Traveler reviews', value: stats.stats.reviews },
                  { icon: Heart, label: 'Wishlist saves', value: stats.stats.wishlist },
                  { icon: Inbox, label: 'New inquiries', value: stats.stats.new_inquiries },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="card flex items-center gap-4 p-5">
                    <span className="sunset-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"><Icon className="h-6 w-6" /></span>
                    <span><span className="block font-display text-[26px] leading-none">{value}</span><span className="mt-1 block text-xs font-bold uppercase tracking-wide text-plum/55">{label}</span></span>
                  </div>
                ))}
              </div>

              <div className="mt-8 grid gap-6 lg:grid-cols-2">
                <section className="card p-6" aria-label="Recent bookings">
                  <h2 className="font-display text-2xl">Recent bookings</h2>
                  <ul className="mt-4 divide-y divide-plum/8">
                    {stats.recent_bookings.map((b: Booking) => (
                      <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <span><b>{b.booking_ref}</b> · {b.package_title}<br /><span className="text-plum/55">{b.customer_name} · {formatDate(b.travel_date)} · {b.travelers} travelers</span></span>
                        <span className="flex items-center gap-2"><b>{money(b.total_price)}</b><StatusBadge status={b.status} /></span>
                      </li>
                    ))}
                    {stats.recent_bookings.length === 0 && <li className="py-3 text-sm text-plum/55">No bookings yet.</li>}
                  </ul>
                  <button className="btn-ghost mt-4" onClick={() => switchTab('bookings')}>Manage bookings</button>
                </section>
                <section className="card p-6" aria-label="Recent activity">
                  <h2 className="font-display text-2xl">Recent activity</h2>
                  <ul className="mt-4 divide-y divide-plum/8">
                    {stats.recent.map((a: any) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <span><b>{titleCase(a.action.replace('.', ' · '))}</b>{a.user_name ? <span className="text-plum/55"> by {a.user_name}</span> : null}</span>
                        <span className="text-xs text-plum/50">{formatDate(a.created_at)}</span>
                      </li>
                    ))}
                    {stats.recent.length === 0 && <li className="py-3 text-sm text-plum/55">No activity yet.</li>}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {stats.by_category.map((c: any) => (
                      <span key={c.category} className="badge bg-peach text-plum/70">{titleCase(c.category)} · {c.n}</span>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )
        )}

        {tab === 'destinations' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1">{searchBar('Search destinations by name or country…')}</div>
              <button className="btn-primary" onClick={() => setDestForm({
                name: '', country: '', region: '', tagline: '', description: '', image_url: '',
                best_season: '', avg_temp: '', language: '', currency: '', featured: false, is_active: true,
              })}><Plus className="h-4 w-4" /> New destination</button>
            </div>

            {destForm && (
              <form onSubmit={saveDestination} className="card mb-6 p-6" aria-label="Destination form">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl">{destForm.id ? 'Edit destination' : 'New destination'}</h2>
                  <button type="button" onClick={() => setDestForm(null)} aria-label="Close form"><X className="h-5 w-5" /></button>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ['name', 'Name *', 'Hunza Valley'], ['country', 'Country *', 'Pakistan'], ['region', 'Region', 'Gilgit-Baltistan'],
                    ['tagline', 'Tagline', 'Turquoise lakes…'], ['best_season', 'Best season', 'Apr - Oct'], ['avg_temp', 'Avg temp', '8-24°C'],
                    ['language', 'Language', 'Urdu'], ['currency', 'Currency', 'PKR'], ['image_url', 'Image URL', 'https://images.unsplash.com/…'],
                  ].map(([k, label, ph]) => (
                    <div key={k}>
                      <label className="label" htmlFor={`dest-${k}`}>{label}</label>
                      <input id={`dest-${k}`} className="input" placeholder={ph} required={k === 'name' || k === 'country'}
                        value={destForm[k] || ''} onChange={(e) => setDestForm({ ...destForm, [k]: e.target.value })} />
                    </div>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="label" htmlFor="dest-description">Description</label>
                    <textarea id="dest-description" className="input" rows={3} value={destForm.description || ''}
                      onChange={(e) => setDestForm({ ...destForm, description: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="checkbox" checked={!!destForm.featured} onChange={(e) => setDestForm({ ...destForm, featured: e.target.checked })} className="h-4 w-4 accent-[#ff6b4a]" /> Featured on homepage
                  </label>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="checkbox" checked={destForm.is_active !== false} onChange={(e) => setDestForm({ ...destForm, is_active: e.target.checked })} className="h-4 w-4 accent-[#ff6b4a]" /> Visible to travelers
                  </label>
                </div>
                <button className="btn-primary mt-5" disabled={saving} type="submit">{saving ? 'Saving…' : destForm.id ? 'Save changes' : 'Create destination'}</button>
              </form>
            )}

            {loading ? <Spinner /> : destinations && (
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className="border-b border-plum/10 bg-peach/50"><tr>
                    <th className="th">Destination</th><th className="th">Country</th><th className="th">Tours</th><th className="th">Featured</th><th className="th">Visible</th><th className="th">Actions</th>
                  </tr></thead>
                  <tbody className="divide-y divide-plum/8">
                    {destinations.data.map((d) => (
                      <tr key={d.id}>
                        <td className="td"><span className="flex items-center gap-3">
                          <img src={d.image_url} alt="" onError={imgFallback} className="h-11 w-16 rounded-xl object-cover" />
                          <span><Link to={`/destinations/${d.slug}`} className="font-bold hover:text-coral2">{d.name}</Link><br /><span className="text-xs text-plum/55">{d.tagline}</span></span>
                        </span></td>
                        <td className="td">{d.country}</td>
                        <td className="td">{d.package_count}</td>
                        <td className="td">{d.featured ? 'Yes' : '—'}</td>
                        <td className="td">{d.is_active ? 'Yes' : 'Hidden'}</td>
                        <td className="td"><span className="flex items-center gap-3">
                          <button className="text-plum/55 transition hover:text-coral2" aria-label={`Edit ${d.name}`}
                            onClick={() => setDestForm({ ...d })}><Pencil className="h-4 w-4" /></button>
                          {deleteCell(`dest-${d.id}`, `Delete ${d.name}`, () => deleteDestination(d))}
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {destinations.data.length === 0 && <p className="p-6 text-sm text-plum/55">No destinations match your search.</p>}
              </div>
            )}
            {destinations && <Pagination page={destinations.page} pages={destinations.pages} onPage={setPage} />}
          </>
        )}

        {tab === 'packages' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1">{searchBar('Search packages by title or destination…')}</div>
              <button className="btn-primary" onClick={() => openPackageForm()}><Plus className="h-4 w-4" /> New package</button>
            </div>

            {pkgForm && (
              <form onSubmit={savePackage} className="card mb-6 p-6" aria-label="Package form">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl">{pkgForm.id ? 'Edit tour package' : 'New tour package'}</h2>
                  <button type="button" onClick={() => setPkgForm(null)} aria-label="Close form"><X className="h-5 w-5" /></button>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="pkg-title">Title *</label>
                    <input id="pkg-title" className="input" required minLength={5} value={pkgForm.title}
                      onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })} placeholder="Hunza Highlights Expedition" />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-dest">Destination *</label>
                    <select id="pkg-dest" className="input" required value={pkgForm.destination_id}
                      onChange={(e) => setPkgForm({ ...pkgForm, destination_id: e.target.value })}>
                      <option value="">Choose…</option>
                      {allDestinations.map((d) => <option key={d.id} value={d.id}>{d.name}, {d.country}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-cat">Category *</label>
                    <select id="pkg-cat" className="input" value={pkgForm.category} onChange={(e) => setPkgForm({ ...pkgForm, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-price">Price / person (USD) *</label>
                    <input id="pkg-price" type="number" min={1} className="input" required value={pkgForm.price_per_person}
                      onChange={(e) => setPkgForm({ ...pkgForm, price_per_person: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-start">Start location</label>
                    <input id="pkg-start" className="input" value={pkgForm.start_location}
                      onChange={(e) => setPkgForm({ ...pkgForm, start_location: e.target.value })} placeholder="Gilgit" />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-days">Duration (days) *</label>
                    <input id="pkg-days" type="number" min={1} max={60} className="input" required value={pkgForm.duration_days}
                      onChange={(e) => setPkgForm({ ...pkgForm, duration_days: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-nights">Nights</label>
                    <input id="pkg-nights" type="number" min={0} max={59} className="input" value={pkgForm.duration_nights}
                      onChange={(e) => setPkgForm({ ...pkgForm, duration_nights: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-group">Max group size</label>
                    <input id="pkg-group" type="number" min={1} max={100} className="input" value={pkgForm.group_size}
                      onChange={(e) => setPkgForm({ ...pkgForm, group_size: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="label" htmlFor="pkg-desc">Description</label>
                    <textarea id="pkg-desc" className="input" rows={3} value={pkgForm.description}
                      onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-image">Cover image URL</label>
                    <input id="pkg-image" className="input" value={pkgForm.image_url}
                      onChange={(e) => setPkgForm({ ...pkgForm, image_url: e.target.value })} placeholder="https://images.unsplash.com/…" />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-images">Gallery URLs (one per line)</label>
                    <textarea id="pkg-images" className="input" rows={3} value={pkgForm.images}
                      onChange={(e) => setPkgForm({ ...pkgForm, images: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pkg-includes">What's included (one per line)</label>
                    <textarea id="pkg-includes" className="input" rows={3} value={pkgForm.includes}
                      onChange={(e) => setPkgForm({ ...pkgForm, includes: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="checkbox" checked={!!pkgForm.featured} onChange={(e) => setPkgForm({ ...pkgForm, featured: e.target.checked })} className="h-4 w-4 accent-[#ff6b4a]" /> Featured
                  </label>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="checkbox" checked={pkgForm.is_active !== false} onChange={(e) => setPkgForm({ ...pkgForm, is_active: e.target.checked })} className="h-4 w-4 accent-[#ff6b4a]" /> Bookable / visible
                  </label>
                </div>
                <button className="btn-primary mt-5" disabled={saving} type="submit">{saving ? 'Saving…' : pkgForm.id ? 'Save changes' : 'Create package'}</button>
              </form>
            )}

            {loading ? <Spinner /> : packages && (
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="border-b border-plum/10 bg-peach/50"><tr>
                    <th className="th">Package</th><th className="th">Destination</th><th className="th">Category</th><th className="th">Price</th><th className="th">Duration</th><th className="th">Rating</th><th className="th">Visible</th><th className="th">Actions</th>
                  </tr></thead>
                  <tbody className="divide-y divide-plum/8">
                    {packages.data.map((p) => (
                      <tr key={p.id}>
                        <td className="td"><span className="flex items-center gap-3">
                          <img src={p.image_url} alt="" onError={imgFallback} className="h-11 w-16 rounded-xl object-cover" />
                          <Link to={`/packages/${p.slug}`} className="font-bold hover:text-coral2">{p.title}</Link>
                        </span></td>
                        <td className="td">{p.destination_name}</td>
                        <td className="td">{titleCase(p.category)}</td>
                        <td className="td font-bold">{money(p.price_per_person)}</td>
                        <td className="td">{p.duration_days}d / {p.duration_nights}n</td>
                        <td className="td">{p.avg_rating ? `${p.avg_rating}★ (${p.review_count})` : '—'}</td>
                        <td className="td">{p.is_active ? 'Yes' : 'Hidden'}</td>
                        <td className="td"><span className="flex items-center gap-3">
                          <button className="text-plum/55 transition hover:text-coral2" aria-label={`Edit ${p.title}`} onClick={() => openPackageForm(p)}><Pencil className="h-4 w-4" /></button>
                          {deleteCell(`pkg-${p.id}`, `Delete ${p.title}`, () => deletePackage(p))}
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {packages.data.length === 0 && <p className="p-6 text-sm text-plum/55">No packages match your search.</p>}
              </div>
            )}
            {packages && <Pagination page={packages.page} pages={packages.pages} onPage={setPage} />}
          </>
        )}

        {tab === 'bookings' && (
          <>
            {searchBar('Search by reference, customer or tour…', (
              <label>
                <span className="sr-only">Filter by status</span>
                <select className="input sm:w-48" value={bookingStatus} onChange={(e) => { setBookingStatus(e.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                </select>
              </label>
            ))}
            {loading ? <Spinner /> : bookings && (
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[900px]">
                  <thead className="border-b border-plum/10 bg-peach/50"><tr>
                    <th className="th">Reference</th><th className="th">Customer</th><th className="th">Tour</th><th className="th">Travel date</th><th className="th">Travelers</th><th className="th">Total</th><th className="th">Status</th><th className="th">Update</th>
                  </tr></thead>
                  <tbody className="divide-y divide-plum/8">
                    {bookings.data.map((b) => (
                      <tr key={b.id}>
                        <td className="td font-bold">{b.booking_ref}</td>
                        <td className="td">{b.customer_name}<br /><span className="text-xs text-plum/55">{b.customer_email}</span></td>
                        <td className="td">{b.package_title}<br /><span className="text-xs text-plum/55">{b.destination_name}</span></td>
                        <td className="td">{formatDate(b.travel_date)}</td>
                        <td className="td">{b.travelers}</td>
                        <td className="td font-bold">{money(b.total_price)}</td>
                        <td className="td"><StatusBadge status={b.status} /></td>
                        <td className="td">
                          <label>
                            <span className="sr-only">Change status for {b.booking_ref}</span>
                            <select className="rounded-lg border border-plum/15 bg-white px-2 py-1.5 text-sm font-medium" value={b.status}
                              onChange={(e) => setBookingStatusAction(b, e.target.value)}>
                              {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                            </select>
                          </label>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {bookings.data.length === 0 && <p className="p-6 text-sm text-plum/55">No bookings match.</p>}
              </div>
            )}
            {bookings && <Pagination page={bookings.page} pages={bookings.pages} onPage={setPage} />}
          </>
        )}

        {tab === 'inquiries' && (
          <>
            {searchBar('Search inquiries by name, email or message…', (
              <label>
                <span className="sr-only">Filter by status</span>
                <select className="input sm:w-48" value={inquiryStatus} onChange={(e) => { setInquiryStatus(e.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
            ))}
            {loading ? <Spinner /> : inquiries && (
              <div className="space-y-4">
                {inquiries.data.map((i) => (
                  <article key={i.id} className="card p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl">{i.subject || 'General inquiry'}</h3>
                        <p className="mt-0.5 text-sm text-plum/60">{i.name} · {i.email}{i.phone ? ` · ${i.phone}` : ''} · {formatDate(i.created_at)}</p>
                        {i.package_title && <p className="mt-1 text-sm">About: <Link to={`/packages/${i.package_slug}`} className="font-bold text-coral2 underline underline-offset-2">{i.package_title}</Link></p>}
                      </div>
                      <StatusBadge status={i.status} />
                    </div>
                    <p className="mt-3 rounded-2xl bg-peach/50 p-4 text-sm leading-relaxed text-plum/75">{i.message}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {(['new', 'contacted', 'closed'] as const).map((s) => (
                        <button key={s} disabled={i.status === s} onClick={() => setInquiryStatusAction(i, s)}
                          className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${i.status === s ? 'bg-plum text-sand' : 'bg-peach text-plum/70 hover:text-coral2'}`}>
                          {titleCase(s)}
                        </button>
                      ))}
                      <span className="ml-auto">{deleteCell(`inq-${i.id}`, 'Delete inquiry', () => deleteInquiry(i))}</span>
                    </div>
                  </article>
                ))}
                {inquiries.data.length === 0 && <p className="card p-6 text-sm text-plum/55">No inquiries match.</p>}
              </div>
            )}
            {inquiries && <Pagination page={inquiries.page} pages={inquiries.pages} onPage={setPage} />}
          </>
        )}
      </div>
    </main>
  );
}
