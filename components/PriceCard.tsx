import Link from "next/link";
import { ArrowRight, Clock, Star } from "lucide-react";
import LiveCount from "@/components/LiveCount";
import { PackFeatures, PACKS } from "@/components/packs";
import { DEPOSIT, PRICE, SEASON, TARGET } from "@/content/pricing";

/** The home page's offer: what a pre-registration costs now, and what each package costs and includes. */
export default function PriceCard() {
  return (
    <div className="pc">
      <div className="pc-head">
        <div>
          <h2>Your pace. Your race</h2>
          <p>Tell us what you need for {SEASON.sessional} on {SEASON.exam}. Subjects that reach {TARGET} pre-registrations go ahead. If yours doesn&apos;t, you get your ₹{DEPOSIT} back.</p>
          <LiveCount />
        </div>
        <img src="/home/paper_to_risk.webp" alt="A Paartha student character in a green hood juggling three subjects" width={720} height={720} loading="lazy" />
      </div>

      <div className="pc-plans">
        {(["topper", "hustler"] as const).map((pack) => (
          <article className={`pc-plan ${pack}`} key={pack}>
            <span className="pc-badge">{pack === "topper" ? <><Star size={14} aria-hidden /> Best for marks</> : <><Clock size={14} aria-hidden /> Opens 48 hours before your exam</>}</span>
            <h3>{PACKS[pack].name}</h3>
            <p className="pc-tag">{PACKS[pack].tag}</p>
            <p className="pc-price"><b>₹{PRICE[pack]}</b></p>
            <p className="pc-each">a subject: ₹{DEPOSIT} now, ₹{PRICE[pack] - DEPOSIT} later</p>
            <PackFeatures pack={pack} />
            <Link className="pc-cta" href="/pre-register">Pre-register <ArrowRight size={17} aria-hidden /></Link>
          </article>
        ))}
      </div>

      <p className="pc-note">Pre-registration closes on {SEASON.closes}. The ₹{DEPOSIT} comes off the price of your package. The rest is payable only if your subject goes ahead. Content is ready by {SEASON.delivery}, and we&apos;ll notify you.</p>
    </div>
  );
}
