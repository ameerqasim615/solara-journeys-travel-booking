import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { imgFallback } from '../lib/format';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-0 px-4 pt-28 sm:px-6 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden rounded-l-[2rem] lg:block">
        <img src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1400&q=80"
          alt="Boat on a turquoise alpine lake at sunset" onError={imgFallback} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-plum/85 to-transparent" />
        <div className="absolute bottom-0 p-10 text-white">
          <p className="font-display text-4xl leading-tight">Your next sunset is<br />already waiting.</p>
          <p className="mt-3 text-white/80">Bookings, wishlists and reviews — all in one traveler dashboard.</p>
        </div>
      </div>
      <div className="card rounded-[2rem] p-8 sm:p-10 lg:rounded-l-none">
        <span className="sunset-grad flex h-12 w-12 items-center justify-center rounded-2xl text-white"><Compass className="h-6 w-6" /></span>
        <h1 className="mt-5 font-display text-4xl">{title}</h1>
        <p className="mt-2 text-plum/65">{subtitle}</p>
        {children}
      </div>
    </main>
  );
}

function PasswordField({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id="auth-password" type={show ? 'text' : 'password'} className="input !pr-12" required minLength={8}
        value={value} onChange={(e) => onChange(e.target.value)} placeholder="At least 8 characters" autoComplete={autoComplete} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-plum/45 hover:text-coral2">
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
}

export function Login() {
  const { login, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const user = await login(email, password);
      toast(`Welcome back, ${user.name.split(' ')[0]}!`);
      const from = (location.state as any)?.from as string | undefined;
      navigate(user.role === 'admin' ? '/admin' : from || '/dashboard');
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Welcome back, traveler" subtitle="Log in to manage bookings, wishlists and reviews.">
      <form onSubmit={submit} className="mt-7 space-y-4">
        <div>
          <label className="label" htmlFor="auth-email">Email</label>
          <input id="auth-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="auth-password">Password</label>
          <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <button className="btn-primary w-full !py-3.5" disabled={busy} type="submit">{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-plum/65">New to Solara? <Link to="/register" className="font-bold text-coral2 underline underline-offset-2">Create an account</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { register, toast } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const user = await register(form.name, form.email, form.password, form.phone || undefined);
      toast(`Welcome to Solara, ${user.name.split(' ')[0]}! Your dashboard is ready.`);
      navigate('/dashboard');
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Start traveling" subtitle="Create a free account to book tours, save wishlists and review trips.">
      <form onSubmit={submit} className="mt-7 space-y-4">
        <div>
          <label className="label" htmlFor="reg-name">Full name</label>
          <input id="reg-name" className="input" required minLength={2} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" className="input" required value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="reg-phone">Phone (optional)</label>
          <input id="reg-phone" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 300 0000000" autoComplete="tel" />
        </div>
        <div>
          <label className="label" htmlFor="auth-password">Password</label>
          <PasswordField value={form.password} onChange={(v) => set('password', v)} autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full !py-3.5" disabled={busy} type="submit">{busy ? 'Creating account…' : 'Create free account'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-plum/65">Already traveling with us? <Link to="/login" className="font-bold text-coral2 underline underline-offset-2">Log in</Link></p>
    </AuthShell>
  );
}
