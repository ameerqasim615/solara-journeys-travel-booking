import type React from 'react';
export const money = (n: number) => `$${n.toLocaleString('en-US')}`;
export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const formatDate = (iso: string) => {
  const d = new Date(iso.includes('T') || iso.length <= 10 ? iso : iso.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const FALLBACK_IMG = 'https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=1400&q=80';
export const imgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const el = e.currentTarget;
  if (!el.dataset.fallback) { el.dataset.fallback = '1'; el.src = FALLBACK_IMG; }
  else { el.style.opacity = '0'; }
};
