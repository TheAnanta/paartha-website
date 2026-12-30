"use client";

import { API_BASE } from "@/lib/api";

/** The steps the API accepts. It only logs them: no name, email or roll number is sent. */
export type Step = "view" | "roll" | "picked" | "signin_start" | "signin_closed" | "signed_in" | "register" | "checkout_opened" | "checkout_closed" | "payment_failed" | "confirm_failed" | "error" | "paid";

const KEY = "paartha-visit";
let visit: { id: string; source?: string } | undefined;

/** A random number for this tab, and where the link said it came from (`?utm_source=`). */
function thisVisit() {
  if (visit) return visit;
  try { visit = JSON.parse(sessionStorage.getItem(KEY) ?? "null") ?? undefined; } catch { /* storage unavailable */ }
  if (!visit) {
    visit = { id: Math.random().toString(36).slice(2, 14).padEnd(8, "0"), source: new URLSearchParams(location.search).get("utm_source")?.slice(0, 40) ?? undefined };
    try { sessionStorage.setItem(KEY, JSON.stringify(visit)); } catch { /* storage unavailable */ }
  }
  return visit;
}

/** Gmail, Instagram and other apps' own browsers often can't finish sign-in or payment. */
export const inApp = () => /; wv\)|FBAN|FBAV|Instagram|WhatsApp|GSA\/|Line\//.test(navigator.userAgent);

/** Reports a step. Never awaited and never fails the page. */
export function track(step: Step, detail?: string) {
  const v = thisVisit();
  void fetch(`${API_BASE}/pre-registrations/events`, {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ step, visit: v.id, source: v.source, in_app: inApp(), detail: detail?.slice(0, 300) }),
  }).catch(() => {});
}
