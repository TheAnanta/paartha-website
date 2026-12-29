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
import { createOrder, getMine, isCode, isRoll, linkedEmail, lookUpRoll, type Mine, normaliseCode, type Subject, usePreregistration, verifyOrder } from "@/lib/preregistration";
import { openCheckout } from "@/lib/razorpay";
import { signUp, startSession } from "@/lib/student";
import { track } from "@/lib/track";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "paartha@theananta.in";
const SAVED = "paartha-prereg";
/** More subjects than this and a group starts folded, and the search box appears. */
const LONG = 12;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const plural = (n: number) => `${n} subject${n === 1 ? "" : "s"}`;
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** A subject typed in by the student. The last row is always an empty one, waiting. */
interface Row { id: number; name: string; code: string; pack: Pack }
interface Selection { code: string; name: string; package: Pack }
/** A payment that went through at Razorpay but that our server hasn't confirmed yet. */
interface Unconfirmed { orderId: string; proof: { razorpay_payment_id: string; razorpay_signature: string } | {} }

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
  const needLinked = !mine && !!who && (!!user || selections.length > 0);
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

  function finished(m: Mine) {
    track("paid");
    takeMine(m);
    setUnconfirmed(null);
    setPicked({});
    setRows([{ id: nextId.current++, name: "", code: "", pack: "topper" }]);
    setStep("pick");
    setJustPaid(true);
    void refresh();
    top.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function confirm(u: User, un: Unconfirmed) {
    setBusy("Confirming your payment…");
    try {
      finished(await verifyOrder(await u.getIdToken(), un.orderId, un.proof));
    } catch (e) {
      track("confirm_failed", messageOf(e, "unknown"));
      setUnconfirmed(un); // the money is with Razorpay: offer to check again, never to pay again
      setError("");
    }
  }

  async function pay(u: User) {
    if (semester === null) return;
    setBusy("Opening payment…");
    const token = await u.getIdToken();
    let order;
    try {
      order = await createOrder(token, semester, selections);
    } catch (e) {
      // Paid from another tab or phone meanwhile: show what they have, and those subjects leave the selection.
      if (e instanceof ApiError && e.code === "already_pre_registered") takeMine(await getMine(token));
      throw e;
    }
    if (!order.razorpay_key_id) return confirm(u, { orderId: order.order_id, proof: {} }); // a test server has no gateway
    track("checkout_opened");
    const r = await openCheckout({ keyId: order.razorpay_key_id, orderId: order.order_id, amountRupees: order.amount, description: `${SEASON.sessional} pre-registration: ${plural(selections.length)}`, email: u.email ?? undefined, name: u.displayName ?? undefined });
    if (r.status === "closed") return track("checkout_closed");
    if (r.status === "failed") track("payment_failed", r.message);
    if (r.status === "failed") throw new Error(`${r.message} You haven't been pre-registered; please try again.`);
    await confirm(u, { orderId: order.order_id, proof: { razorpay_payment_id: r.paymentId, razorpay_signature: r.signature } });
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
    void run(async () => {
      let u = user;
      if (!u) {
        setBusy("Signing you in…");
        track("signin_start");
        u = await signInWithGitam(domain && onDomain(linked, domain) ? linked! : undefined, domain); // nothing may be awaited before this, or the pop-up is blocked
        if (!u) return track("signin_closed");
        track("signed_in");
        if (domain && !onDomain(u.email, domain)) {
          await signOut(auth);
          throw new Error(`${roll} signs in with an @${domain} account, not ${u.email}.`);
        }
        setUser(u);
        // They may have picked another account than the one pre-filled. Block it before anything is created or paid.
        const expected = isRoll(roll) ? linked ?? (await linkedEmail(roll).catch(() => null)) : null;
        if (expected && expected !== u.email?.toLowerCase()) {
          await signOut(auth);
          throw new Error(`${roll} is linked to a different email than ${u.email}. Check the roll number, or sign in with the linked account.`);
        }
      }
      if (!mine) {
        setBusy("Checking your account…");
        const s = await startSession(await u.getIdToken(), u.photoURL);
        if (s.outcome === "needs_sign_up") { track("register"); setStep("register"); top.current?.scrollIntoView(); return; }
        const m = await getMine(await u.getIdToken());
        takeMine(m);
        if (selections.some((x) => m.subjects.some((p) => p.code === x.code))) throw new Error("You've already pre-registered for some of these. We've taken them off; check your list and continue.");
      }
      await pay(u);
    });
  };

  const register = (name: string, roll: string) => void run(async () => {
    if (!user) return;
    setBusy("Setting up your account…");
    // Checked again here because the roll number can be changed on this form.
    if (!onDomain(user.email, domainFor(roll))) throw new Error(`${roll} signs in with an @${domainFor(roll)} account. Go back, sign out and use that one.`);
    const expected = await linkedEmail(roll).catch(() => null);
    if (expected && expected !== user.email?.toLowerCase()) throw new Error(`${roll} is linked to a different email. Go back, sign out and sign in with that account.`);
    try {
      await signUp(await user.getIdToken(), { name, roll_number: roll, semester: semester ?? undefined, photo_url: user.photoURL });
    } catch (e) {
      if (e instanceof ApiError && e.code === "already_registered") throw new Error(`This roll number is already on Paartha with another email. Write to ${SUPPORT} from this GITAM account and we'll move it over.`);
      throw e;
    }
    setMine({ semester, subjects: [] });
    setStep("pick"); // if the payment window is closed, they are back at their list, signed in
    await pay(user);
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
    return <div ref={top}><RegisterForm user={user} roll={roll} total={total} count={selections.length} busy={busy} error={error} onSubmit={register} onBack={() => { setStep("pick"); setError(""); }} /></div>;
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

      {unconfirmed && user && (
        <section className="pr-mine" role="alert">
          <h2>We&rsquo;re still confirming your payment</h2>
          <p>Please don&rsquo;t pay again. If money left your account, it&rsquo;s safe and we&rsquo;ll count it.</p>
          <button type="button" className="pr-pay" disabled={!!busy} onClick={() => void run(() => confirm(user, unconfirmed))}>{busy || "Check again"}</button>
        </section>
      )}

      {justPaid && <PushPrompt />}

      {mine && mine.subjects.length > 0 && <MySubjects mine={mine} count={count} fresh={justPaid} />}

      {!info.open ? (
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
              ? selections.length > 0 && <small className="pr-who">Next: sign in with your @{domain} Google account.</small>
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

/** First time on Paartha: two details, then straight on to the payment. */
function RegisterForm({ user, roll: typed, total, count, busy, error, onSubmit, onBack }: { user: User; roll: string; total: number; count: number; busy: string; error: string; onSubmit: (name: string, roll: string) => void; onBack: () => void }) {
  const [name, setName] = useState(user.displayName ?? "");
  const [roll, setRoll] = useState(typed);
  const ok = name.trim().length > 0 && roll.trim().length >= 3;
  return (
    <form className="pr-reg" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) onSubmit(name.trim(), roll.trim()); }}>
      <h1>One last thing</h1>
      <p className="muted">You&rsquo;re new here, so we&rsquo;ll set up your Paartha account for {user.email}. Your {plural(count)} {count === 1 ? "is" : "are"} saved.</p>
      <label className="fld">Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} required /></label>
      <label className="fld">Roll number<input value={roll} onChange={(e) => setRoll(e.target.value.toUpperCase())} autoFocus={!typed} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30} required /></label>
      {error && <p className="acct-msg bad" role="alert">{error}</p>}
      <button className="pr-pay" type="submit" disabled={!ok || !!busy}>{busy || `Continue to pay ${inr(total)}`}</button>
      <button className="pr-link" type="button" onClick={onBack}>Back to my subjects</button>
    </form>
  );
}
