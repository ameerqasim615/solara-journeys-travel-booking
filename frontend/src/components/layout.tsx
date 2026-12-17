import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Menu, X, LayoutDashboard, ShieldCheck, LogOut, Plane, MapPin, Mail, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';

const links = [
  { to: '/', label: 'Home' },
  { to: '/destinations', label: 'Destinations' },
  { to: '/packages', label: 'Tour Packages' },
  { to: '/contact', label: 'Contact' },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Solara Journeys home">
      <span className="sunset-grad flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow">
        <Compass className="h-5 w-5" />
      </span>
      <span className={`font-display text-[22px] leading-none ${light ? 'text-sand' : 'text-plum'}`}>
        Solara <span className="sunset-text">Journeys</span>
      </span>
    </Link>
  );
}

export function Navbar() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [location.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-bold transition ${isActive ? 'bg-peach text-coral2' : 'text-plum/70 hover:text-coral2'}`;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition ${scrolled || open ? 'bg-sand/95 shadow-[0_8px_30px_-18px_rgba(51,24,43,.5)] backdrop-blur' : 'bg-sand/70 backdrop-blur'}`}>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkCls}>{l.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <>
              <Link to="/dashboard" className="btn-ghost !py-2"><LayoutDashboard className="h-4 w-4" /> My trips</Link>
              {user.role === 'admin' && <Link to="/admin" className="btn-dark !py-2"><ShieldCheck className="h-4 w-4" /> Admin</Link>}
              <button className="btn-ghost !px-3 !py-2" onClick={() => { logout(); navigate('/'); }} aria-label="Log out"><LogOut className="h-4 w-4" /></button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost !py-2">Log in</Link>
              <Link to="/register" className="btn-primary !py-2"><Plane className="h-4 w-4" /> Start traveling</Link>
            </>
          )}
        </div>
        <button className="btn-ghost !px-3 lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-plum/10 px-4 pb-5 pt-2 lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkCls}>{l.label}</NavLink>)}
            {user ? (
              <>
                <NavLink to="/dashboard" className={linkCls}>My trips</NavLink>
                {user.role === 'admin' && <NavLink to="/admin" className={linkCls}>Admin dashboard</NavLink>}
                <button className="rounded-full px-4 py-2 text-left text-sm font-bold text-coral2" onClick={() => { logout(); navigate('/'); }}>Log out ({user.name})</button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link to="/login" className="btn-ghost flex-1">Log in</Link>
                <Link to="/register" className="btn-primary flex-1">Register</Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 bg-plum text-sand">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-sand/70">
            Curated destinations, guided tour packages and honest per-person pricing — planned by travelers,
            for travelers, from the Karakoram to the Aegean.
          </p>
          <p className="mt-4 flex items-center gap-2 text-sm text-sand/70"><Mail className="h-4 w-4 text-gold" /> hello@solara-journeys.example</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-sand/70"><Phone className="h-4 w-4 text-gold" /> +92 300 0000000</p>
        </div>
        <nav aria-label="Explore">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold">Explore</h3>
          <ul className="mt-4 space-y-2 text-sm text-sand/80">
            <li><Link className="hover:text-gold" to="/destinations">Destinations</Link></li>
            <li><Link className="hover:text-gold" to="/packages">Tour packages</Link></li>
            <li><Link className="hover:text-gold" to="/packages?category=beach">Beach escapes</Link></li>
            <li><Link className="hover:text-gold" to="/packages?category=mountain">Mountain journeys</Link></li>
          </ul>
        </nav>
        <nav aria-label="Company">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold">Company</h3>
          <ul className="mt-4 space-y-2 text-sm text-sand/80">
            <li><Link className="hover:text-gold" to="/contact">Contact & inquiries</Link></li>
            <li><Link className="hover:text-gold" to="/dashboard">My trips & wishlist</Link></li>
            <li><Link className="hover:text-gold" to="/register">Create account</Link></li>
            <li className="flex items-center gap-1 text-sand/60"><MapPin className="h-3.5 w-3.5" /> Lahore · Dubai · Online</li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-sand/10 py-5 text-center text-xs text-sand/50">
        © {new Date().getFullYear()} Solara Journeys — demo portfolio project. Prices in USD per person.
      </div>
    </footer>
  );
}
