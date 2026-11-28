"use client";

import type { User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PackFeatures, PACKS, useCountdown } from "@/components/packs";
import { inr } from "@/components/shop";
import { addToCart, type Course, type CoursePackages, getPackages, type Pack, type PackageOption } from "@/lib/student";

/** Topper and Last-min Hustler for one subject, side by side, each of which goes to the cart. */
export default function PackageDialog({ user, course, onClose }: { user: User; course: Course; onClose: () => void }) {
  const router = useRouter();
  const [data, setData] = useState<CoursePackages | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try { setData(await getPackages(await user.getIdToken(), course.id)); } catch (e) { setError(e instanceof Error ? e.message : "We couldn't load the packages."); }
  }, [user, course.id]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const f = Array.from(box.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; opener?.focus?.(); };
  }, [onClose]);

  async function buy(p: PackageOption) {
    setError("");
    setBusy(true);
    try {
      await addToCart(await user.getIdToken(), course.id, p.tier);
      router.push("/cart");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't add that package.");
      setBusy(false);
    }
  }

  const paid = (data?.packages ?? []).filter((p): p is PackageOption & { key: Pack } => p.key !== "free");
  return createPortal(
    <div className="pc-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pc-modal" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="pk-title">
        <button type="button" className="pc-x" aria-label="Close" onClick={onClose}>×</button>
        <h2 id="pk-title">Choose how you want to prepare</h2>
        <p className="pc-sub">{course.code} · {course.title}</p>
        {error && <p className="acct-msg bad">{error}</p>}
        {!data && !error && <p>Loading…</p>}
        <div className="pc-plans">{paid.map((p) => (<Plan key={p.key} p={p} busy={busy} onBuy={() => buy(p)} onOpened={load} />))}</div>
      </div>
    </div>,
    document.body,
  );
}

function Plan({ p, busy, onBuy, onOpened }: { p: PackageOption & { key: Pack }; busy: boolean; onBuy: () => void; onOpened: () => void }) {
  const closed = !p.owned && p.available === false;
  const wait = useCountdown(closed ? p.available_from : null, onOpened);
  return (
    <article className={`pc-plan ${p.key}`}>
      <span className="pc-badge">{p.owned ? "In your plan" : p.key === "topper" ? "Best for marks" : closed ? wait : "Open now"}</span>
      <h3>{PACKS[p.key].name}</h3>
      <p className="pc-tag">{PACKS[p.key].tag}</p>
      <p className="pc-price"><b>{inr(p.price)}</b></p>
      <PackFeatures pack={p.key} />
      <button type="button" className="pc-cta" disabled={busy || p.owned || closed} onClick={onBuy}>
        {p.owned ? "You already have this" : closed ? wait : `Get ${p.key === "topper" ? "Topper" : "Hustler"}`}
      </button>
    </article>
  );
}
