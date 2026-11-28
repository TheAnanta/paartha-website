// The student API the Flutter app uses (sign-in, courses, cart, payments), called from the website.
import { API_BASE, ApiError } from "@/lib/api";

export interface Course {
  id: string;
  code: string;
  title: string;
  category: string;
  description: string;
  image: string;
  image_color: string | null;
  thumbnail: string | null;
  price: number;
  regular_price: number;
  purchased: boolean;
  enrolled: boolean;
  pre_registration: boolean;
  available_from: string | null;
}
export type Pack = "topper" | "hustler";
/** A single-subject line: the package it buys. */
export type CartItem = Course & { tier?: number; package?: Pack; tag?: string };
/** A bundle: one line for 2-4 subjects at one price. */
export interface CartBundle { id: string; mode: Pack; price: number; single_total: number; savings: number; courses: Course[] }
export interface PackageOption { key: "free" | Pack; tier?: number; price: number; available?: boolean; owned?: boolean; available_from?: string | null }
export interface CoursePackages { course_id: string; sessional: string | null; packages: PackageOption[] }
export interface BundleMode { key: Pack; prices: Record<string, number>; available: boolean; available_from?: string | null }
export interface BundleCandidate { course_id: string; code: string; title: string; price_single_topper: number; price_single_hustler: number; can_topper?: boolean; can_hustler?: boolean; in_cart: boolean }
export interface BundleOptions { modes: BundleMode[]; candidates: BundleCandidate[] }
export interface Cart {
  items: CartItem[];
  bundles?: CartBundle[];
  subtotal: number;
  coupon: { code: string; percent: number; discount: number } | null;
  mudras_available: number;
  mudras_applied: number;
  mudra_discount: number;
  total: number;
}
export interface PaymentStart { payment_id: string; amount: number; razorpay_order_id?: string; razorpay_key_id?: string }
export interface PaymentRecord { id: string; status: "successful" | "pending" | "failed"; courses: Course[]; subtotal: number; tax: number }
export interface Checkout { payment_id: string; status: "successful" | "pending" | "failed"; amount: number; razorpay_order_id: string | null; razorpay_key_id: string | null }
export type Session = { outcome: "signed_in" | "needs_sign_up" | "device_exists" | "device_exhausted"; roll_number?: string };

/** The same text the app's pre-registration sheet shows. Product copy, as in the backend's PLAN. */
export const PLAN = {
  name: "Gandiva",
  tag: "Sessional 2",
  features: ["content unlocked for unit 3-5", "access to handwritten notes", "access to fast prep cheatsheets", "access to important and PYQs"],
};

/** Marks a request as coming from the website: the API skips the device check and never binds a device for it. */
const WEB_ID = "paartha-website";

async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-platform": "web", "x-web-id": WEB_ID },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? "Something went wrong. Try again.");
  return json as T;
}

export const startSession = (token: string, photoUrl?: string | null) =>
  call<Session>(token, "POST", "/auth/session", { ...(photoUrl?.startsWith("https://") ? { photo_url: photoUrl } : {}) });
export const signUp = (token: string, b: { name: string; roll_number: string; invited_by?: string; photo_url?: string | null }) =>
  call<unknown>(token, "POST", "/auth/sign-up", { name: b.name, roll_number: b.roll_number, invited_by: b.invited_by || undefined, ...(b.photo_url?.startsWith("https://") ? { photo_url: b.photo_url } : {}) });
export const listCourses = (token: string) => call<Course[]>(token, "GET", "/courses");
export const getCart = (token: string) => call<Cart>(token, "GET", "/cart");
/** `tier` picks the package (the server keeps the package and uses the sessional's own tier); without it, Topper. */
export const addToCart = (token: string, id: string, tier?: number) => call<Cart>(token, "PUT", `/cart/items/${encodeURIComponent(id)}`, tier ? { tier } : undefined);
export const getPackages = (token: string, id: string) => call<CoursePackages>(token, "GET", `/courses/${encodeURIComponent(id)}/packages`);
export const getBundles = (token: string) => call<BundleOptions>(token, "GET", "/bundles");
export const addBundle = (token: string, mode: Pack, courseIds: string[]) => call<Cart>(token, "POST", "/cart/bundle", { mode, course_ids: courseIds });
export const removeBundle = (token: string, id: string) => call<Cart>(token, "DELETE", `/cart/bundle/${encodeURIComponent(id)}`);
export const startPayment = (token: string) => call<PaymentStart>(token, "POST", "/payments");
export const verifyPayment = (token: string, id: string, proof: { razorpay_payment_id: string; razorpay_signature: string } | {}) =>
  call<PaymentRecord>(token, "POST", `/payments/${id}/verify`, proof);
export const removeFromCart = (token: string, id: string) => call<Cart>(token, "DELETE", `/cart/items/${encodeURIComponent(id)}`);
/** course id -> how many students are shown as taking it. */
export const getCensus = (token: string) => call<Record<string, number>>(token, "GET", "/courses/census");
/** The Razorpay order for an existing payment (the desktop app opens /pay/<payment id>). */
export const getCheckout = (token: string, id: string) => call<Checkout>(token, "GET", `/payments/${encodeURIComponent(id)}/checkout`);
