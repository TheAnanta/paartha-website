"use client";

import type { User } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PACKS, useCountdown } from "@/components/packs";
import { inr } from "@/components/shop";
import StudentGate from "@/components/StudentGate";
import { addBundle, type BundleCandidate, type BundleMode, type BundleOptions, getBundles, type Pack } from "@/lib/student";

export default function BundlesClient() {
  return <StudentGate>{(user) => <Bundles user={user} />}</StudentGate>;
}

const MIN = 2, MAX = 4;
const each = (total: number, n: number) => `${total % n === 0 ? "" : "about "}${inr(Math.round(total / n))} each`;

function Bundles({ user }: { user: User }) {
  const router = useRouter();
  const [data, setData] = useState<BundleOptions | null>(null);
  const [mode, setMode] = useState<Pack>("topper");
  const [size, setSize] = useState(MIN);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await getBundles(await user.getIdToken())); } catch (e) { setError(e instanceof Error ? e.message : "We couldn't load the bundles."); }
  }, [user]);
  useEffect(() => { void load(); }, [load]);

  const canBuy = (c: BundleCandidate, m: Pack) => (m === "topper" ? c.can_topper : c.can_hustler) !== false;
  const single = (c: BundleCandidate) => (mode === "topper" ? c.price_single_topper : c.price_single_hustler);
  const current = data?.modes.find((m) => m.key === mode);
  const offered = data?.candidates.filter((c) => canBuy(c, mode)) ?? [];
  // The bundle being made: the size chosen, or more once more subjects than that are picked.
  const count = Math.min(MAX, Math.max(MIN, size, picked.length));
  const complete = picked.length === count;
  const price = current?.prices[count];
  const saving = price !== undefined && complete ? offered.filter((c) => picked.includes(c.course_id)).reduce((s, c) => s + single(c), 0) - price : 0;

  const pickMode = (m: Pack) => { setMode(m); setPicked((ids) => ids.filter((id) => data?.candidates.some((c) => c.course_id === id && canBuy(c, m)))); };
  const pickSize = (n: number) => { setSize(n); setPicked((ids) => ids.slice(0, n)); };
  const toggle = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < MAX ? [...ids, id] : ids));

  async function buy() {
    setError("");
    setBusy(true);
    try {
      await addBundle(await user.getIdToken(), mode, picked);
      router.push("/cart");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't add that bundle.");
      setBusy(false);
    }
  }

  return (
    <div className="bundles">
      <div className="acct-hero" style={{ marginTop: 24 }}>
        <h1 style={{ fontSize: 40, letterSpacing: -1, margin: 0 }}>Bundles</h1>
        <Link className="acct-link" href="/courses">All courses</Link>
        <Link className="acct-link" style={{ marginLeft: 12 }} href="/cart">Your cart</Link>
      </div>
      <p className="muted">One payment for 2 to 4 subjects, and the more you take the less each one costs.</p>
      {error && <p className="acct-msg bad">{error}</p>}
      {!data ? (!error && <p className="muted">Loading…</p>) : data.modes.length === 0 ? <p className="muted">Bundles aren&apos;t on sale right now.</p> : (
        <>
          <h2 className="section">Choose a package</h2>
          <div className="bn-modes">{data.modes.map((m) => (<Mode key={m.key} m={m} on={m.key === mode} onPick={() => pickMode(m.key)} onOpened={load} />))}</div>

          <h2 className="section">Choose a bundle</h2>
          <div className="bn-sizes">
            {Object.entries(current?.prices ?? {}).map(([n, total]) => (
              <button type="button" key={n} aria-pressed={Number(n) === count} disabled={Number(n) > offered.length && Number(n) !== count} onClick={() => pickSize(Number(n))}>
                <span>{n} subjects</span><b>{inr(total)}</b><small>{each(total, Number(n))}</small>
              </button>
            ))}
          </div>

          <h2 className="section">Pick your subjects <small className="muted">{picked.length} of {count} picked</small></h2>
          {offered.length === 0 && <p className="muted">There are no subjects to bundle right now.</p>}
          <div className="bn-subjects">
            {offered.map((c) => {
              const on = picked.includes(c.course_id);
              return (
                <button type="button" key={c.course_id} aria-pressed={on} disabled={!on && picked.length >= MAX} onClick={() => toggle(c.course_id)}>
                  <i aria-hidden>{on ? "✓" : ""}</i><span><b>{c.title}</b><small>{c.code}</small></span><em>{inr(single(c))}</em>
                </button>
              );
            })}
          </div>

          <Bar price={price} saving={saving} missing={count - picked.length} current={current} busy={busy} onBuy={buy} />
        </>
      )}
    </div>
  );
}

function Mode({ m, on, onPick, onOpened }: { m: BundleMode; on: boolean; onPick: () => void; onOpened: () => void }) {
  const wait = useCountdown(m.available ? null : m.available_from, onOpened);
  const lowest = Math.min(...Object.entries(m.prices).map(([n, total]) => Math.ceil(total / Number(n))));
  return (
    <button type="button" aria-pressed={on} onClick={onPick}>
      <span className="pc-badge">{!m.available ? wait : m.key === "topper" ? "Best for marks" : "Open now"}</span>
      <b>{PACKS[m.key].name}</b>
      <small>{PACKS[m.key].tag}</small>
      <em>from <strong>{inr(lowest)}</strong> a subject</em>
    </button>
  );
}

function Bar({ price, saving, missing, current, busy, onBuy }: { price?: number; saving: number; missing: number; current?: BundleMode; busy: boolean; onBuy: () => void }) {
  const closed = current !== undefined && !current.available;
  const wait = useCountdown(closed ? current?.available_from : null);
  return (
    <div className="bn-bar">
      <div>
        <b>{price === undefined ? "Pick at least 2" : inr(price)}</b>
        <small>{missing > 0 ? `Pick ${missing} more subject${missing === 1 ? "" : "s"}` : saving > 0 ? `You save ${inr(saving)}` : ""}</small>
      </div>
      <button type="button" className="pill" disabled={busy || closed || missing !== 0 || price === undefined} onClick={onBuy}>{busy ? "Opening cart…" : closed ? wait : "Buy bundle"}</button>
    </div>
  );
}
