"use client";

import { Check, ChevronDown, PartyPopper, Share2, ShieldCheck, X } from "lucide-react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SubjectProgress } from "@/components/LiveCount";
import PushPrompt from "@/components/PushPrompt";
import { PackFeatures, PACKS } from "@/components/packs";
import { DEPOSIT, type Pack, PRICE, SEASON, TARGET, VIDEO } from "@/content/pricing";
import { ApiError } from "@/lib/api";
import { auth } from "@/lib/firebase";
import { domainFor, isGitamEmail, onDomain, signInWithGitam } from "@/lib/gitam";
import { createGuestOrder, createOrder, getMine, isCode, isRoll, linkedEmail, lookUpRoll, type Mine, normaliseCode, type Subject, usePreregistration, verifyGuestOrder, verifyOrder } from "@/lib/preregistration";
import { openCheckout } from "@/lib/razorpay";
import { signUp, startSession } from "@/lib/student";
import { inApp, track } from "@/lib/track";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "paartha@theananta.in";
const SAVED = "paartha-prereg";
/** A payment made before signing in, waiting to be put on an account. */
const PAID = "paartha-prereg-paid";
/** More subjects than this and a group starts folded, and the search box appears. */
const LONG = 12;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const plural = (n: number) => `${n} subject${n === 1 ? "" : "s"}`;
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** A subject typed in by the student. The last row is always an empty one, waiting. */
interface Row { id: number; name: string; code: string; pack: Pack }
interface Selection { code: string; name: string; package: Pack }
interface Paid { roll: string; total: number; codes: string[] }
/** A payment that went through at Razorpay but that our server hasn't confirmed yet. `guest` when made before signing in. */
interface Unconfirmed { orderId: string; proof: { razorpay_payment_id: string; razorpay_signature: string } | {}; guest?: Paid }

export default function PreRegisterClient() {
  const { info, failed, refresh } = usePreregistration();
  const [user, setUser] = useState<User | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [roll, setRoll] = useState("");
  /** Who the roll number belongs to: undefined while unknown, null when we don't have it. */
  const [who, setWho] = useState<{ name: string; email: string } | null>();
  /** The whole email linked to the roll number. Never rendered. */
  const [linked, setLinked] = useState<string | null>(null);
  const [semester, setSemester] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false); // "Change" was pressed on a semester we worked out
  const [picked, setPicked] = useState<Record<string, Pack>>({});
  const [rows, setRows] = useState<Row[]>([{ id: 0, name: "", code: "", pack: "topper" }]);
  const [find, setFind] = useState("");
  const [step, setStep] = useState<"pick" | "register">("pick");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [justPaid, setJustPaid] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [embedded, setEmbedded] = useState(false); // inside another app's browser
  useEffect(() => setEmbedded(inApp()), []);
  const [unconfirmed, setUnconfirmed] = useState<Unconfirmed | null>(null);
  const nextId = useRef(1);
  const top = useRef<HTMLDivElement>(null);
  const rollRef = useRef<HTMLInputElement>(null);
  const semesterRef = useRef<HTMLFieldSetElement>(null);

  // What was chosen survives a refresh, a blocked pop-up or a closed payment window.
  const restored = useRef(false);
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVED) ?? "null") as { roll?: string; semester: number | null; picked: Record<string, Pack>; rows: Row[] } | null;
      if (s) {
        setRoll(s.roll ?? "");
        setSemester(s.semester);
        setPicked(s.picked);
        setRows(s.rows);
        nextId.current = Math.max(...s.rows.map((r) => r.id)) + 1;
      }
    } catch { /* nothing saved, or storage is unavailable */ }
    restored.current = true;
    try {
      const p = JSON.parse(localStorage.getItem(PAID) ?? "null") as Paid | null;
      if (p) { setPaid(p); setRoll(p.roll); }
    } catch { /* storage unavailable */ }
  }, []);
  const keepPaid = useCallback((p: Paid | null) => {
    setPaid(p);
    try { if (p) localStorage.setItem(PAID, JSON.stringify(p)); else localStorage.removeItem(PAID); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try { sessionStorage.setItem(SAVED, JSON.stringify({ roll, semester, picked, rows })); } catch { /* storage unavailable */ }
  }, [roll, semester, picked, rows]);

  const takeMine = useCallback((m: Mine) => {
    setMine(m);
    setSemester((s) => s ?? m.semester);
  }, []);
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    // A personal account left signed in from the old website counts as signed out here.
    if (!u || !isGitamEmail(u.email)) { setUser(null); setMine(null); return; }
    setUser(u);
    try { takeMine(await getMine(await u.getIdToken())); } catch { /* not registered yet, or offline: paying will find out */ }
  }), [takeMine]);
  // Once the account shows everything that was paid for, there is nothing left to claim.
  useEffect(() => {
    if (mine && paid && paid.codes.every((c) => mine.subjects.some((s) => s.code === c))) keepPaid(null);
  }, [mine, paid, keepPaid]);

  useEffect(() => {
    setWho(undefined);
    if (!isRoll(roll)) return;
    let stale = false; // an older answer must not land on a newer number
    lookUpRoll(roll).then((s) => { if (!stale) setWho(s); }).catch(() => { /* the page works without it */ });
    return () => { stale = true; };
  }, [roll]);

  /** The signed-in account isn't the one linked to the roll number. Only for someone without an account yet. */
  const wrongEmail = !mine && !!user && !!linked && linked !== user.email?.toLowerCase();
  /** The GITAM domain this roll number has to sign in with. */
  const domain = isRoll(roll) ? domainFor(roll) : undefined;
  const wrongDomain = !mine && !!user && !!domain && !onDomain(user.email, domain);

  const paidCodes = useMemo(() => new Set(mine?.subjects.map((s) => s.code)), [mine]);
  const listed = useMemo(() => new Map(info?.subjects.map((s) => [s.code, s])), [info]);
  // A subject already picked stays in view when the semester changes, since it is still being paid for.
  // One taken in several semesters shows once: under the chosen semester if it is there, otherwise where it is listed first.
  const offered = info?.subjects.filter((s, i, all) => !paidCodes.has(s.code) && (s.semester === semester
    || (picked[s.code] && !all.some((o, j) => o.code === s.code && (o.semester === semester || j < i))))) ?? [];

  /** Why a typed-in row doesn't count yet ("" when it does, or when it is simply empty). */
  const problemWith = (r: Row, i: number): string => {
    const code = normaliseCode(r.code), name = r.name.trim();
    if (!code && !name) return "";
    if (name.length < 2) return "Add the subject's name.";
    if (!code) return "Add the subject's code, e.g. CSEN2001.";
    if (!isCode(code)) return "That code doesn't look complete, e.g. CSEN2001.";
    if (paidCodes.has(code)) return "You've already pre-registered for this one.";
    if (rows.some((o, j) => j < i && normaliseCode(o.code) === code) || picked[code]) return "This subject is already in your list.";
    return "";
  };
  const counts = (r: Row, i: number) => r.name.trim() !== "" && r.code.trim() !== "" && !problemWith(r, i);

  const selections: Selection[] = [
    ...Object.entries(picked).filter(([code]) => listed.has(code) && !paidCodes.has(code)).map(([code, pack]) => ({ code, name: listed.get(code)!.name, package: pack })),
    ...rows.filter(counts).map((r) => ({ code: normaliseCode(r.code), name: r.name.trim(), package: r.pack })),
  ];
  const max = (info?.max_subjects ?? 8) - paidCodes.size;
  const full = selections.length >= max;
  const total = selections.length * DEPOSIT;
  const later = selections.reduce((s, x) => s + PRICE[x.package] - DEPOSIT, 0);

  // Where people get to, so we can see where they stop.
  const rollEntered = isRoll(roll), hasPicked = selections.length > 0;
  useEffect(() => { track("view"); }, []);
  useEffect(() => { if (rollEntered) track("roll"); }, [rollEntered]);
  useEffect(() => { if (hasPicked) track("picked"); }, [hasPicked]);

  // Fetched once it is about to be needed, so it is ready when the button is tapped: a pop-up opened after waiting is blocked.
  const needLinked = !mine && !!who && (!!user || !!paid || selections.length > 0);
  useEffect(() => {
    setLinked(null);
    if (!needLinked) return;
    let stale = false;
    linkedEmail(roll).then((e) => { if (!stale) setLinked(e); }).catch(() => { /* sign-in shows the account chooser instead */ });
    return () => { stale = true; };
  }, [roll, needLinked]);

  // Filling the last row in brings the next empty one, until the limit.
  const lastDone = rows.length === 0 || counts(rows[rows.length - 1], rows.length - 1);
  useEffect(() => {
    if (lastDone && !full) setRows((rs) => [...rs, { id: nextId.current++, name: "", code: "", pack: "topper" }]);
  }, [lastDone, full]);

  // The roll number says which semester they are in; if its year is one we don't know, they are asked instead.
  const unlocked = !!mine || isRoll(roll);
  function changeRoll(typed: string) {
    const r = typed.replace(/\D/g, "").slice(0, 10);
    setRoll(r);
    setSemester(isRoll(r) ? info?.semester_by_year[r.slice(0, 4)] ?? null : null);
    setChoosing(false);
    setFind("");
    setError("");
  }

  const setRow = (id: number, change: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const removeRow = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));
  /** A code we already offer selects that card instead of making a second entry for the same subject. */
  function leaveCode(r: Row) {
    const s = listed.get(normaliseCode(r.code));
    if (!s || paidCodes.has(s.code)) return;
    setPicked((p) => ({ ...p, [s.code]: p[s.code] ?? r.pack }));
    setRow(r.id, { name: "", code: "" });
  }
  const toggle = (code: string) => setPicked((p) => {
    const { [code]: had, ...rest } = p;
    return had ? rest : full ? p : { ...p, [code]: "topper" };
  });

  function clearSelection() {
    setUnconfirmed(null);
    setPicked({});
    setRows([{ id: nextId.current++, name: "", code: "", pack: "topper" }]);
  }

  function finished(m: Mine) {
    takeMine(m);
    clearSelection();
    setStep("pick");
    setJustPaid(true);
    void refresh();
    top.current?.scrollIntoView({ behavior: "smooth" });
  }

  /** Shows the signed-in account's subjects, asking for sign-up details first if they're new. `bought`: they have just paid as a guest. */
  async function attach(u: User, bought: boolean) {
    setBusy(bought ? "Saving it to your account…" : "Finding your subjects…");
    const s = await startSession(await u.getIdToken(), u.photoURL);
    if (s.outcome === "needs_sign_up") { track("register"); setStep("register"); top.current?.scrollIntoView(); return; }
    const m = await getMine(await u.getIdToken()); // the server claims any guest payment here
    if (bought) { finished(m); keepPaid(null); return; }
    takeMine(m);
    setStep("pick");
    if (m.subjects.length === 0) setError(`No pre-registration found for ${u.email}.`);
  }

  async function confirm(un: Unconfirmed) {
    setBusy("Confirming your payment…");
    try {
      if (un.guest) {
        await verifyGuestOrder(un.orderId, un.proof);
      } else {
        if (!user) return;
        finished(await verifyOrder(await user.getIdToken(), un.orderId, un.proof));
        track("paid");
        return;
      }
    } catch (e) {
      track("confirm_failed", messageOf(e, "unknown"));
      setUnconfirmed(un); // the money is with Razorpay: offer to check again, never to pay again
      setError("");
      return;
    }
    track("paid");
    keepPaid(un.guest);
    clearSelection();
    top.current?.scrollIntoView({ behavior: "smooth" });
    if (user) await attach(user, true); // already signed in: nothing more to ask
  }

  /** Someone with an account pays as themselves; everyone else pays with the roll number and signs in afterwards. */
  async function pay() {
    if (semester === null) return;
    setBusy("Opening payment…");
    const own = mine && user ? user : null;
    let order;
    try {
      order = own ? await createOrder(await own.getIdToken(), semester, selections) : await createGuestOrder(roll, semester, selections);
    } catch (e) {
      // Paid from another tab or phone meanwhile: show what they have, and those subjects leave the selection.
      if (own && e instanceof ApiError && e.code === "already_pre_registered") takeMine(await getMine(await own.getIdToken()));
      throw e;
    }
    const guest = own ? undefined : { roll, total: order.amount, codes: selections.map((x) => x.code) };
    if (!order.razorpay_key_id) return confirm({ orderId: order.order_id, proof: {}, guest }); // a test server has no gateway
    track("checkout_opened");
    const r = await openCheckout({ keyId: order.razorpay_key_id, orderId: order.order_id, amountRupees: order.amount, description: `${SEASON.sessional} pre-registration: ${plural(selections.length)}`, email: user?.email ?? undefined, name: user?.displayName ?? undefined });
    if (r.status === "closed") return track("checkout_closed");
    if (r.status === "failed") track("payment_failed", r.message);
    if (r.status === "failed") throw new Error(`${r.message} You haven't been pre-registered; please try again.`);
    await confirm({ orderId: order.order_id, proof: { razorpay_payment_id: r.paymentId, razorpay_signature: r.signature }, guest });
  }

  async function run(what: () => Promise<void>) {
    setError("");
    try { await what(); } catch (e) {
      const message = messageOf(e, "Something went wrong. Please try again.");
      track("error", e instanceof ApiError ? `${e.code}: ${message}` : message);
      setError(message);
    } finally { setBusy(""); }
  }

  const go = () => {
    if (!unlocked) { rollRef.current?.focus(); return; }
    if (semester === null) {
      setError("Choose your semester first.");
      semesterRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    void run(pay);
  };

  /** Signs in: after paying, to put the payment on the roll number's account; or later, on any browser, to see it. */
  const signIn = () => void run(async () => {
    const need = paid ? domainFor(paid.roll) : undefined;
    let u = user;
    if (!u) {
      setBusy("Signing you in…");
      track("signin_start");
      u = await signInWithGitam(need && onDomain(linked, need) ? linked! : undefined, need); // nothing may be awaited before this, or the pop-up is blocked
      if (!u) return track("signin_closed");
      track("signed_in");
    }
    if (paid && need) {
      if (!onDomain(u.email, need)) {
        await signOut(auth);
        throw new Error(`${paid.roll} signs in with an @${need} account, not ${u.email}.`);
      }
      const expected = linked ?? (await linkedEmail(paid.roll).catch(() => null));
      if (expected && expected !== u.email?.toLowerCase()) {
        await signOut(auth);
        throw new Error(`${paid.roll} is linked to a different email than ${u.email}. Sign in with the linked account, or write to ${SUPPORT}.`);
      }
    }
    setUser(u);
    await attach(u, !!paid);
  });

  const register = (name: string, own: string) => void run(async () => {
    if (!user) return;
    setBusy("Setting up your account…");
    if (!isRoll(own)) throw new Error("Check your roll number: it is 10 digits, starting with the year you joined.");
    if (!onDomain(user.email, domainFor(own))) throw new Error(`${own} signs in with an @${domainFor(own)} account. Go back, sign out and use that one.`);
    const expected = await linkedEmail(own).catch(() => null);
    if (expected && expected !== user.email?.toLowerCase()) throw new Error(`${own} is linked to a different email. Go back, sign out and sign in with that account.`);
    try {
      await signUp(await user.getIdToken(), { name, roll_number: own, semester: semester ?? info?.semester_by_year[own.slice(0, 4)], photo_url: user.photoURL });
    } catch (e) {
      if (e instanceof ApiError && e.code === "already_registered") throw new Error(`This roll number is already on Paartha with another email. Your payment is safe: write to ${SUPPORT} from this GITAM account and we'll move it over.`);
      throw e;
    }
    await attach(user, !!paid);
  });

  if (!info) {
    return (
      <div className="pr-hero">
        <Heading />
        {failed
          ? <p className="acct-msg bad" role="alert">We couldn&rsquo;t load the subjects. <button type="button" className="pr-link" onClick={() => void refresh()}>Try again</button></p>
          : <p className="muted" role="status">Loading subjects…</p>}
      </div>
    );
  }

  if (step === "register" && user) {
    return <div ref={top}><RegisterForm user={user} roll={paid?.roll ?? roll} paid={!!paid} busy={busy} error={error} onSubmit={register} onBack={() => { setStep("pick"); setError(""); }} /></div>;
  }

  const students = info.counts.students;
  const count = (code: string) => info.counts.subjects[code] ?? 0;
  const query = offered.length > LONG ? find.trim().toLowerCase() : "";
  const found = offered.filter((s) => s.name.toLowerCase().includes(query) || s.code.includes(normaliseCode(query) || "-"));
  const card = (s: Subject) => {
    const pack = picked[s.code], video = s.maths ? VIDEO.maths : VIDEO.other;
    return (
      <li key={s.code} className={`pr-card${pack ? " on" : ""}`}>
        <button type="button" className="pr-head" aria-pressed={!!pack} disabled={!pack && full} onClick={() => toggle(s.code)}>
          <span className="pr-tick" aria-hidden>{pack && <Check size={17} strokeWidth={3.5} />}</span>
          <span className="pr-name"><b>{s.name}</b><small>{s.code} · {video}</small></span>
          <SubjectProgress n={count(s.code)} target={info.target} />
        </button>
        {pack && <PackChoice id={s.code} value={pack} maths={s.maths} open={selections[0]?.code === s.code} onChange={(p) => setPicked((o) => ({ ...o, [s.code]: p }))} />}
      </li>
    );
  };
  const needChips = semester === null || choosing;
  const groups = [...new Set(offered.map((s) => s.group))];

  return (
    <div ref={top}>
      <div className="pr-hero">
        <Heading />
        {students > 0 && <p className="livecount"><i aria-hidden />{students.toLocaleString("en-IN")} {students === 1 ? "student has" : "students have"} pre-registered</p>}
      </div>

      {!mine && !paid && (
        <div className="pr-already">
          <p>Already paid? <button type="button" className="pr-link" disabled={!!busy} onClick={signIn}>Sign in to see your subjects</button></p>
          {embedded && <p className="pr-recheck">Google sign-in is often blocked inside this app. If it doesn&rsquo;t work, open this page in Chrome or Safari from the menu.</p>}
          {!info.open && error && <p className="acct-msg bad" role="alert">{error}</p>}
        </div>
      )}

      {unconfirmed && (unconfirmed.guest || user) && (
        <section className="pr-mine" role="alert">
          <h2>We&rsquo;re still confirming your payment</h2>
          <p>Please don&rsquo;t pay again. If money left your account, it&rsquo;s safe and we&rsquo;ll count it.</p>
          <button type="button" className="pr-pay" disabled={!!busy} onClick={() => void run(() => confirm(unconfirmed))}>{busy || "Check again"}</button>
        </section>
      )}

      {justPaid && <PushPrompt />}

      {mine && mine.subjects.length > 0 && <MySubjects mine={mine} count={count} fresh={justPaid} />}

      {paid && (
        <section className="pr-mine" aria-live="polite">
          <h2><PartyPopper size={30} aria-hidden />{inr(paid.total)} paid. One step left.</h2>
          <p>Sign in with the @{domainFor(paid.roll)} account for {paid.roll} to see your subjects. Your payment is saved against that roll number.</p>
          {embedded && !user && <p className="pr-recheck">Google sign-in is often blocked inside this app. Open this page in Chrome or Safari from the menu, then tap &ldquo;Sign in to see your subjects&rdquo;. Your payment is safe.</p>}
          {error && <p className="acct-msg bad" role="alert">{error}</p>}
          <button type="button" className="pr-pay" disabled={!!busy} onClick={signIn}>{busy || (user ? "Finish" : "Sign in with Google")}</button>
          <p>{user ? <>{user.email} · <button type="button" className="pr-link" onClick={() => void signOut(auth)}>Sign out</button></> : <button type="button" className="pr-link" onClick={() => { keepPaid(null); changeRoll(""); }}>Pay for a different roll number</button>}</p>
        </section>
      )}

      {paid ? null : !info.open ? (
        <section className="acct-card">
          <h2>Pre-registration is closed</h2>
          <p>Subjects with {TARGET} pre-registrations are going ahead for {SEASON.sessional}. Deposits for the others go back to the account that paid.</p>
        </section>
      ) : max <= 0 ? null : (
        <>
          {mine && mine.subjects.length > 0 && <h2 className="pr-h">Add more subjects</h2>}

          {!mine && (
            <div className="pr-roll">
              <label htmlFor="pr-roll">What&rsquo;s your roll number?</label>
              <input id="pr-roll" ref={rollRef} value={roll} inputMode="numeric" autoComplete="off" placeholder="e.g. 2025000000" aria-describedby="pr-rollnote" onChange={(e) => changeRoll(e.target.value)} />
              <p id="pr-rollnote" className={roll.length === 10 && !unlocked ? "pr-hint" : "pr-sub"}>
                {roll.length === 10 && !unlocked ? "Please check it: roll numbers start with the year you joined." : "All 10 digits. It tells us your semester and shows your subjects."}
              </p>
              <div aria-live="polite">
                {who && !wrongEmail && !wrongDomain && <p className="pr-who-is"><Check size={20} strokeWidth={3} aria-hidden /><span><b>{who.name}</b><small>{who.email}</small>Use this email when you sign in.</span></p>}
                {wrongDomain && !wrongEmail && <p className="pr-recheck" role="alert">{roll} signs in with an @{domain} account, but you&rsquo;re signed in as {user.email}. Check the roll number, or <button type="button" className="pr-link" onClick={() => void signOut(auth)}>sign out</button> and use that one.</p>}
                {wrongEmail && <p className="pr-recheck" role="alert">{roll} is linked to {who?.email}, but you&rsquo;re signed in as {user.email}. Check the roll number, or <button type="button" className="pr-link" onClick={() => void signOut(auth)}>sign out</button> and use the linked account.</p>}
                {who === null && <p className="pr-sub">New to Paartha? Check that {roll} is your roll number, then carry on. Your pre-registration is saved against it.</p>}
              </div>
            </div>
          )}

          {!unlocked ? null : needChips ? (
            <fieldset className="pr-sem" ref={semesterRef}>
              <legend>Which semester are you in?</legend>
              <div>
                {info.semesters.map((n) => (
                  <label key={n}><input type="radio" name="semester" checked={semester === n} onChange={() => { setSemester(n); setChoosing(false); setFind(""); setError(""); }} /><span><span className="sr">Semester </span>{n}</span></label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="pr-semline" role="status">Semester {semester} <button type="button" className="pr-link" onClick={() => setChoosing(true)}>Change</button></p>
          )}

          <fieldset className="pr-lock" disabled={!unlocked}>
          {semester !== null && offered.length > 0 && (
            <section aria-labelledby="pr-pick">
              <h2 className="pr-h" id="pr-pick">Pick your subjects</h2>
              {offered.length > LONG && <input className="pr-find" type="search" value={find} placeholder="Search by name or code" aria-label="Search subjects" onChange={(e) => setFind(e.target.value)} />}
              {query ? (
                found.length > 0 ? <ul className="pr-list">{found.map(card)}</ul> : <p className="pr-sub" role="status">No match. Type your subject in below and we&rsquo;ll count it.</p>
              ) : groups.length === 1 ? <ul className="pr-list">{offered.map(card)}</ul> : groups.map((group) => {
                const items = offered.filter((s) => s.group === group), chosen = items.filter((s) => picked[s.code]).length;
                return (
                  <details key={`${semester}-${group}`} className="pr-group" open={items.length <= LONG}>
                    <summary><b>{group}</b><small>{plural(items.length)}{chosen > 0 && `, ${chosen} picked`}</small><ChevronDown size={20} aria-hidden /></summary>
                    <ul className="pr-list">{items.map(card)}</ul>
                  </details>
                );
              })}
            </section>
          )}

          <section aria-labelledby="pr-own">
            <h2 className="pr-h" id="pr-own">{offered.length > 0 ? "Add another subject" : "Add your subjects"}</h2>
            <p className="pr-sub">{offered.length > 0 ? "Not in the list? Type it in." : "Type in what you want us to cover."} We take up any subject that reaches {TARGET} pre-registrations.</p>
            <ul className="pr-list">
              {rows.map((r, i) => {
                const ok = counts(r, i), problem = problemWith(r, i), n = count(normaliseCode(r.code)), blank = !r.name && !r.code;
                if (blank && full) return null;
                return (
                  <li key={r.id} className={`pr-card own${ok ? " on" : ""}`}>
                    <div className="pr-row">
                      <label>Subject name<input value={r.name} maxLength={100} autoComplete="off" placeholder="e.g. Operating Systems" aria-describedby={problem ? `pr-p${r.id}` : undefined} onChange={(e) => setRow(r.id, { name: e.target.value })} /></label>
                      <label>Subject code<input value={r.code} maxLength={16} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="e.g. CSEN2001" aria-describedby={problem ? `pr-p${r.id}` : undefined} onChange={(e) => setRow(r.id, { code: e.target.value.toUpperCase() })} onBlur={() => leaveCode(r)} /></label>
                      {!blank && <button type="button" className="pr-x" aria-label={`Remove ${r.name || r.code}`} onClick={() => removeRow(r.id)}><X size={20} aria-hidden /></button>}
                    </div>
                    {problem && <p className="pr-hint" id={`pr-p${r.id}`}>{problem}</p>}
                    {ok && n > 0 && <SubjectProgress n={n} target={info.target} />}
                    {ok && <PackChoice id={`own${r.id}`} value={r.pack} open={selections[0]?.code === normaliseCode(r.code)} onChange={(pack) => setRow(r.id, { pack })} />}
                  </li>
                );
              })}
            </ul>
            {full && <p className="pr-sub">That&rsquo;s the most you can pre-register for: {plural(info.max_subjects)}.</p>}
          </section>

          </fieldset>

          <p className="pr-promise">
            <ShieldCheck size={26} aria-hidden />
            <span><b>We take up a subject once it reaches {TARGET} pre-registrations. If yours doesn&rsquo;t, you get its {inr(DEPOSIT)} back.</b> The {inr(DEPOSIT)} comes off the price, so you never pay it twice. The rest is payable only if the subject goes ahead. Content is ready by {SEASON.delivery}, and we&rsquo;ll notify you. <Link href="/terms#6-refunds-and-cancellations">Refund terms</Link></span>
          </p>

          {/* Someone who has already paid sees their subjects and Share, not an idle pay bar. */}
          {(selections.length > 0 || !mine?.subjects.length || error) && (
          <div className="pr-bar">
            {error && <p className="acct-msg bad" role="alert">{error}</p>}
            <div className="pr-barrow">
              <div aria-live="polite">
                {!unlocked
                  ? <><b>{inr(DEPOSIT)} a subject</b><small>Enter your roll number to start</small></>
                  : selections.length === 0
                  ? <><b>{inr(DEPOSIT)} a subject</b><small>Add one to continue</small></>
                  : <><b>{plural(selections.length)} · {inr(total)} now</b><small>{inr(later)} later, only if {selections.length === 1 ? "it goes" : "they go"} ahead</small></>}
              </div>
              <button type="button" className="pr-pay" disabled={!unlocked || wrongEmail || wrongDomain || selections.length === 0 || !!busy || !!unconfirmed} onClick={go}>{busy || (!unlocked || selections.length === 0 ? "Pre-register" : `Pay ${inr(total)}`)}</button>
            </div>
            {selections.length > 0 && <small className="pr-who">{inr(DEPOSIT)} back for any subject that doesn&rsquo;t reach {TARGET} pre-registrations.</small>}
            {!user
              ? selections.length > 0 && <small className="pr-who">Pay first, then sign in with your @{domain} Google account.</small>
              : <small className="pr-who">{user.email} · <button type="button" className="pr-link" onClick={() => void signOut(auth)}>Sign out</button></small>}
          </div>
          )}
        </>
      )}
    </div>
  );
}

function Heading() {
  return (
    <>
      <h1>Help us build Paartha for {SEASON.sessional}</h1>
      <p>Tell us which subjects you need for {SEASON.exam}. Pre-register for {inr(DEPOSIT)} a subject by <b>{SEASON.closesShort}</b>.</p>
    </>
  );
}

/** Topper or Last-min Hustler for one subject, with everything each one includes. */
function PackChoice({ id, value, maths, open, onChange }: { id: string; value: Pack; maths?: boolean; open: boolean; onChange: (p: Pack) => void }) {
  const [shown, setShown] = useState(open);
  return (
    <div className="pr-packs">
      <div role="radiogroup" aria-label="Package">
        {(["topper", "hustler"] as const).map((p) => (
          <label key={p} className={value === p ? "on" : ""}>
            <input type="radio" name={`pack-${id}`} checked={value === p} onChange={() => onChange(p)} />
            <span className="pr-ptop"><b>{PACKS[p].name}</b><b>{inr(PRICE[p])}</b></span>
            <small>{p === "topper" ? PACKS[p].tag : "Opens 48 hours before the exam"}</small>
            <span className="pr-now">{inr(DEPOSIT)} now, {inr(PRICE[p] - DEPOSIT)} later</span>
            {shown && <PackFeatures pack={p} maths={maths} />}
          </label>
        ))}
      </div>
      <button type="button" className="pr-more" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? "Hide what's included" : "See everything included"}<ChevronDown size={18} aria-hidden /></button>
    </div>
  );
}

function MySubjects({ mine, count, fresh }: { mine: Mine; count: (code: string) => number; fresh: boolean }) {
  const [shared, setShared] = useState(false);
  async function share() {
    const url = `${window.location.origin}/pre-register`;
    const text = `I've pre-registered for ${mine.subjects.map((s) => s.name).join(", ")} on Paartha. If ${TARGET} of us join, they'll cover it for ${SEASON.sessional}. Closes ${SEASON.closesShort}.`;
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShared(true);
      setTimeout(() => setShared(false), 2500);
    } catch { /* they closed the share sheet */ }
  }
  return (
    <section className="pr-mine" aria-live="polite">
      <h2>{fresh && <PartyPopper size={30} aria-hidden />}{fresh ? "You're in. Thank you!" : "You're pre-registered"}</h2>
      <p>Get your classmates in to reach {TARGET} faster.</p>
      <ul>
        {mine.subjects.map((s) => (<li key={s.code}><span><b>{s.name}</b><small>{s.code} · {PACKS[s.package]?.name}</small></span><SubjectProgress n={count(s.code)} target={TARGET} /></li>))}
      </ul>
      <button type="button" className="pr-pay" onClick={share}><Share2 size={18} aria-hidden /> {shared ? "Link copied" : "Share with classmates"}</button>
    </section>
  );
}

/** First time on Paartha: a name and roll number. After a guest payment the roll number is the one paid for. */
function RegisterForm({ user, roll: typed, paid, busy, error, onSubmit, onBack }: { user: User; roll: string; paid: boolean; busy: string; error: string; onSubmit: (name: string, roll: string) => void; onBack: () => void }) {
  const [name, setName] = useState(user.displayName ?? "");
  const [roll, setRoll] = useState(typed);
  const ok = name.trim().length > 0 && isRoll(roll);
  return (
    <form className="pr-reg" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) onSubmit(name.trim(), roll); }}>
      <h1>One last thing</h1>
      <p className="muted">You&rsquo;re new here, so we&rsquo;ll set up your Paartha account for {user.email}.{paid && " Your payment is saved."}</p>
      <label className="fld">Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} required /></label>
      <label className="fld">Roll number<input value={roll} readOnly={paid} inputMode="numeric" autoComplete="off" onChange={(e) => setRoll(e.target.value.replace(/\D/g, "").slice(0, 10))} required /></label>
      {error && <p className="acct-msg bad" role="alert">{error}</p>}
      <button className="pr-pay" type="submit" disabled={!ok || !!busy}>{busy || "Finish"}</button>
      <button className="pr-link" type="button" onClick={onBack}>Back</button>
    </form>
  );
}
