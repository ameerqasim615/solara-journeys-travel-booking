import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mail, Phone, MapPin, Clock3, Send, CheckCircle2 } from 'lucide-react';
import { api, type Paged, type TourPackage } from '../lib/api';
import { useApp } from '../context/AppContext';

export default function Contact() {
  const { user, toast } = useApp();
  const [params] = useSearchParams();
  const [packages, setPackages] = useState<TourPackage[]>([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '', package_id: params.get('package') || '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => { api<Paged<TourPackage>>('/api/packages?limit=24').then((r) => setPackages(r.data)).catch(() => {}); }, []);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email })); }, [user]);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const r = await api<{ message: string }>('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({ ...form, package_id: form.package_id ? +form.package_id : undefined, phone: form.phone || undefined }),
      });
      toast(r.message);
      setSent(true);
    } catch (err: any) { toast(err.message, 'error'); } finally { setSending(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-coral2">Contact & inquiries</p>
      <h1 className="mt-2 font-display text-5xl">Talk to a travel designer</h1>
      <p className="mt-3 max-w-2xl text-plum/65">Custom honeymoon, family reunion, corporate retreat — or just a question about a tour. We reply within one business day.</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          {[
            { icon: Mail, title: 'Email us', text: 'hello@solara-journeys.example' },
            { icon: Phone, title: 'Call / WhatsApp', text: '+92 300 0000000' },
            { icon: MapPin, title: 'Studio', text: 'Lahore · Dubai · Online worldwide' },
            { icon: Clock3, title: 'Hours', text: 'Mon–Sat, 9am–8pm (PKT)' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card flex items-center gap-4 p-5">
              <span className="sunset-grad flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"><Icon className="h-5 w-5" /></span>
              <span><span className="block text-xs font-extrabold uppercase tracking-wider text-plum/50">{title}</span><span className="font-bold">{text}</span></span>
            </div>
          ))}
          <div className="overflow-hidden rounded-3xl">
            <img src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1000&q=80"
              alt="Traveler with a map planning a journey" className="h-56 w-full object-cover" loading="lazy" />
          </div>
        </aside>

        {sent ? (
          <div className="card flex flex-col items-center justify-center p-12 text-center">
            <CheckCircle2 className="h-14 w-14 text-lagoon" />
            <h2 className="mt-4 font-display text-3xl">Message sent!</h2>
            <p className="mt-2 max-w-md text-plum/65">Thanks for reaching out — a travel designer will reply within one business day. Meanwhile, browse our tours for inspiration.</p>
            <button className="btn-ghost mt-6" onClick={() => { setSent(false); setForm((f) => ({ ...f, subject: '', message: '' })); }}>Send another message</button>
          </div>
        ) : (
          <form onSubmit={submit} className="card p-6 sm:p-8" aria-label="Contact form">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="ct-name">Your name</label>
                <input id="ct-name" className="input" required minLength={2} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" />
              </div>
              <div>
                <label className="label" htmlFor="ct-email">Email</label>
                <input id="ct-email" type="email" className="input" required value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="label" htmlFor="ct-phone">Phone (optional)</label>
                <input id="ct-phone" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 300 0000000" />
              </div>
              <div>
                <label className="label" htmlFor="ct-package">Related tour (optional)</label>
                <select id="ct-package" className="input" value={form.package_id} onChange={(e) => set('package_id', e.target.value)}>
                  <option value="">General inquiry</option>
                  {packages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="ct-subject">Subject</label>
                <input id="ct-subject" className="input" maxLength={140} value={form.subject} onChange={(e) => set('subject', e.target.value)} placeholder="Honeymoon in October — 5 days, 2 travelers" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="ct-message">Message</label>
                <textarea id="ct-message" className="input" rows={6} required minLength={5} maxLength={2000}
                  value={form.message} onChange={(e) => set('message', e.target.value)}
                  placeholder="Tell us where you dream of going, your dates, travelers and budget…" />
              </div>
            </div>
            <button className="btn-primary mt-6 !px-8" disabled={sending} type="submit">
              <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send inquiry'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
