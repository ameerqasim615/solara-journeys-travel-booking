export type Role = 'admin' | 'customer';
export interface User { id: number; name: string; email: string; role: Role; phone?: string | null; created_at?: string }

export interface Destination {
  id: number; slug: string; name: string; country: string; region: string; tagline: string;
  description: string; image_url: string; best_season: string; avg_temp: string; language: string;
  currency: string; featured: boolean; is_active: boolean; package_count?: number; from_price?: number | null;
  packages?: TourPackage[]; reviews?: Review[]; created_at: string;
}

export interface TourPackage {
  id: number; slug: string; destination_id: number; title: string; description: string; category: string;
  price_per_person: number; duration_days: number; duration_nights: number; group_size: number;
  start_location: string; image_url: string; featured: boolean; is_active: boolean;
  destination_name?: string; destination_country?: string; destination_slug?: string;
  avg_rating: number | null; review_count: number;
  images: { url: string; alt: string }[]; includes: string[];
  in_wishlist?: boolean; destination?: Destination | null; reviews?: Review[]; similar?: TourPackage[];
  created_at: string;
}

export interface Booking {
  id: number; booking_ref: string; user_id: number; package_id: number; travel_date: string;
  travelers: number; price_per_person: number; total_price: number; status: string;
  contact_name: string; contact_email: string; contact_phone?: string | null; special_requests: string;
  package_title?: string; package_slug?: string; package_image?: string; duration_days?: number;
  destination_name?: string; destination_country?: string; customer_name?: string; customer_email?: string;
  created_at: string;
}

export interface Review {
  id: number; user_id: number; package_id: number; rating: number; title: string; comment: string;
  reviewer_name?: string; package_title?: string; package_slug?: string; created_at: string;
}

export interface Inquiry {
  id: number; package_id: number | null; package_title?: string; package_slug?: string;
  name: string; email: string; phone?: string | null; subject: string; message: string;
  status: string; created_at: string;
}

export interface Paged<T> { data: T[]; page: number; limit: number; total: number; pages: number }

export const CATEGORIES = ['beach', 'mountain', 'city', 'culture', 'adventure', 'family', 'honeymoon'];

const BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';
export const getToken = () => localStorage.getItem('solara_token');
export const setToken = (t: string | null) => (t ? localStorage.setItem('solara_token', t) : localStorage.removeItem('solara_token'));

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running on port 8787?', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as any).error || `Request failed (${res.status})`, res.status);
  return data as T;
}

export const qs = (params: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
