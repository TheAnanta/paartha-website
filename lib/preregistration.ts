"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE, ApiError } from "@/lib/api";
import { call } from "@/lib/student";
import type { Pack } from "@/content/pricing";

export interface Subject { semester: number; group: string; code: string; name: string; maths: boolean }
export interface PreregInfo {
  open: boolean;
  deposit: number;
  target: number;
  max_subjects: number;
  prices: Record<Pack, number>;
  semesters: number[];
  /** Joining year, as in the first four digits of a roll number, to semester. */
  semester_by_year: Record<string, number>;
  subjects: Subject[];
  /** Paid pre-registrations: students altogether, and per subject code. */
  counts: { students: number; subjects: Record<string, number> };
}
export interface MySubject { code: string; name: string; package: Pack; semester: number; deposit: number }
export interface Mine { semester: number | null; subjects: MySubject[] }
export interface PreregOrder { order_id: string; amount: number; razorpay_key_id: string | null }

export const getMine = (token: string) => call<Mine>(token, "GET", "/pre-registrations/mine");
export const createOrder = (token: string, semester: number, subjects: { code: string; name: string; package: Pack }[]) =>
  call<PreregOrder>(token, "POST", "/pre-registrations/orders", { semester, subjects });
export const verifyOrder = (token: string, id: string, proof: { razorpay_payment_id: string; razorpay_signature: string } | {}) =>
  call<Mine>(token, "POST", `/pre-registrations/orders/${encodeURIComponent(id)}/verify`, proof);

/** For the two calls made before anyone has signed in. */
async function guest<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/pre-registrations/guest/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json.error?.code ?? "error", json.error?.message ?? "Something went wrong. Please try again.");
  return json as T;
}
export const createGuestOrder = (roll_number: string, semester: number, subjects: { code: string; name: string; package: Pack }[]) =>
  guest<PreregOrder>("orders", { roll_number, semester, subjects });
export const verifyGuestOrder = (id: string, proof: { razorpay_payment_id: string; razorpay_signature: string } | {}) =>
  guest<{ ok: true }>(`orders/${encodeURIComponent(id)}/verify`, proof);

// The same rules as the API, so a mistake shows up while typing.
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const isCode = (code: string) => /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{5,12}$/.test(code);

/** GITAM roll numbers are ten digits starting with the joining year. */
export const isRoll = (roll: string) => /^20\d{8}$/.test(roll);

async function askRoll(path: string, roll_number: string) {
  const res = await fetch(`${API_BASE}/pre-registrations/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ roll_number }) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
/** The masked name and email held for a roll number, to show; null when we don't have it. */
export const lookUpRoll = async (roll: string): Promise<{ name: string; email: string } | null> => (await askRoll("roll", roll)).student;
/** The whole linked email: for Google sign-in and the match check, never for the screen. */
export const linkedEmail = async (roll: string): Promise<string | null> => (await askRoll("roll/email", roll)).email;

const EVERY = 15_000;

/** What is on offer with live numbers, fetched again every 15 seconds while the tab is being looked at. */
export function usePreregistration() {
  const [info, setInfo] = useState<PreregInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/pre-registrations`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json() as PreregInfo;
      setInfo({ ...data, counts: { ...data.counts, students: data.counts.students + 50 } });
      setFailed(false);
    } catch {
      setFailed(true); // keep showing the last numbers we had
    }
  }, []);
  useEffect(() => {
    void refresh();
    const tick = () => { if (document.visibilityState === "visible") void refresh(); };
    const t = setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [refresh]);
  return { info, failed, refresh };
}
