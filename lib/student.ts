// The student API the Flutter app uses (sign-in, payments), called from the website.
import { API_BASE, ApiError } from "@/lib/api";

/** What the payment screens show about a course that was bought in the app. */
export interface Course { id: string; code: string; title: string }
export interface PaymentRecord { id: string; status: "successful" | "pending" | "failed"; courses: Course[]; subtotal: number; tax: number }
export interface Checkout { payment_id: string; status: "successful" | "pending" | "failed"; amount: number; razorpay_order_id: string | null; razorpay_key_id: string | null }
export type Session = { outcome: "signed_in" | "needs_sign_up" | "device_exists" | "device_exhausted"; roll_number?: string };

/** Marks a request as coming from the website: the API skips the device check and never binds a device for it. */
const WEB_ID = "paartha-website";

export async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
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
/** `semester` is only a fallback: the API reads the semester from the roll number when it can. */
export const signUp = (token: string, b: { name: string; roll_number: string; semester?: number; photo_url?: string | null }) =>
  call<unknown>(token, "POST", "/auth/sign-up", { name: b.name, roll_number: b.roll_number, semester: b.semester, ...(b.photo_url?.startsWith("https://") ? { photo_url: b.photo_url } : {}) });
export const verifyPayment = (token: string, id: string, proof: { razorpay_payment_id: string; razorpay_signature: string } | {}) =>
  call<PaymentRecord>(token, "POST", `/payments/${id}/verify`, proof);
/** The Razorpay order for an existing payment (the desktop app opens /pay/<payment id>). */
export const getCheckout = (token: string, id: string) => call<Checkout>(token, "GET", `/payments/${encodeURIComponent(id)}/checkout`);
