"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Clock, Minus, Star } from "lucide-react";
import { BUNDLES, FEATURES, type Pack, SEASON, SINGLE, type Size, SIZES, type Year } from "@/content/pricing";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const NAMES: Record<Pack, { name: string; tag: string }> = {
  topper: { name: "Topper", tag: "Score full marks" },
  hustler: { name: "Last-min Hustler", tag: "Score well within 1-2 hrs" },
};

function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; text: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="pc-choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.text}</button>
      ))}
    </div>
  );
}

/** The home page's offer: the promotion and every price in one card, switched by year and by how many subjects. */
export default function PriceCard() {
  const [year, setYear] = useState<Year>("first");
  const [size, setSize] = useState<Size>(3);

  return (
    <div className="pc">
      <div className="pc-head">
        <div>
          <h2>No more picking which paper to risk</h2>
          <p>{SEASON.sessional}: units {SEASON.units}. Take more subjects together and pay less for each.</p>
          <Choice label="Your year" value={year} onChange={setYear} options={[{ value: "first", text: "1st year" }, { value: "other", text: "2nd year and above" }]} />
          <Choice label="How many subjects" value={size} onChange={setSize} options={SIZES.map((n) => ({ value: n, text: n === 1 ? "1 subject" : `${n} subjects` }))} />
        </div>
        <img src="/home/paper_to_risk.webp" alt="A Paartha student character in a green hood juggling three subjects" width={720} height={720} loading="lazy" />
      </div>

      <div className="pc-plans">
        {(["topper", "hustler"] as const).map((pack) => {
          const price = size === 1 ? SINGLE[pack] : BUNDLES[year][pack][size];
          const saving = SINGLE[pack] * size - price;
          const each = price / size;
          // The website's cart sells one subject at Topper; everything else is bought in the app.
          const onWeb = pack === "topper" && size === 1;
          return (
            <article className={`pc-plan ${pack}`} key={pack}>
              <span className="pc-badge">{pack === "topper" ? <><Star size={14} aria-hidden /> Best for marks</> : <><Clock size={14} aria-hidden /> Opens 48 hours before your exam</>}</span>
              <h3>{NAMES[pack].name}</h3>
              <p className="pc-tag">{NAMES[pack].tag}</p>
              <p className="pc-price" aria-live="polite"><b>{inr(price)}</b>{saving > 0 && <s>{inr(SINGLE[pack] * size)}</s>}</p>
              <p className="pc-each">
                {size === 1 ? "for one subject" : <>{Number.isInteger(each) ? "" : "about "}{inr(Math.round(each))} a subject</>}
                {saving > 0 && <strong>You save {inr(saving)}</strong>}
              </p>
              <ul>
                {FEATURES.map((f) => {
                  const included = pack === "topper" || f.hustler;
                  return (
                    <li key={f.label} className={included ? "" : "off"}>
                      {included ? <Check size={17} strokeWidth={3} aria-hidden /> : <Minus size={17} aria-hidden />}
                      <span>{f.label}<span className="sr">{included ? ", included" : ", not included"}</span></span>
                    </li>
                  );
                })}
              </ul>
              {onWeb
                ? <Link className="pc-cta" href="/courses">Buy on the web <ArrowRight size={17} aria-hidden /></Link>
                : <a className="pc-cta" href="#download">Get it in the app <ArrowRight size={17} aria-hidden /></a>}
            </article>
          );
        })}
      </div>

      <p className="pc-note">
        <strong>Not ready to pay?</strong> Preview Unit {SEASON.previewUnit} of every course for free. Bundles and Last-min Hustler are bought in the Paartha app, version 1.0.2 or later.
        {year === "first" && size > 1 && " First-year bundle prices apply when every subject in the bundle is a first-year subject."}
        {" "}On iPhone, courses are unlocked with mudras.
      </p>
    </div>
  );
}
