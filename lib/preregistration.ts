"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE } from "@/lib/api";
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

// The same rules as the API, so a mistake shows up while typing.
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const isCode = (code: string) => /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{5,12}$/.test(code);

/** GITAM roll numbers are ten digits starting with the joining year. */
export const isRoll = (roll: string) => /^20\d{8}$/.test(roll);

/** The masked name and the linked email held for a roll number; null when we don't have it. */
export async function lookUpRoll(roll_number: string): Promise<{ name: string; email: string } | null> {
  const res = await fetch(`${API_BASE}/pre-registrations/roll`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ roll_number }) });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()).student;
}

const EVERY = 15_000;

/** What is on offer with live numbers, fetched again every 15 seconds while the tab is being looked at. */
export function usePreregistration() {
  const [info, setInfo] = useState<PreregInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/pre-registrations`);
      if (!res.ok) throw new Error(String(res.status));
      setInfo(await res.json() as PreregInfo);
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
