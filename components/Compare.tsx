import { Check, Minus } from "lucide-react";
import { EDUCATORS } from "@/content/educators";
import { DEPOSIT, PRICE, SEASON, TARGET } from "@/content/pricing";

const SOURCES = ["Paartha", "Faculty PPTs", "Class notes", "Past papers + AI", "YouTube", "Other apps"];

/** One cell each, in the order of SOURCES. true is a tick, false a dash, a string says "it depends". "Past papers + AI" is GITAM repository papers answered with a chatbot. */
const ROWS: [string, ...(boolean | string)[]][] = [
  ["Important questions grouped by marks, with model answers", true, false, false, false, false, false],
  ["Complete notes for revision", true, "150+ pages of slides", "Mostly incomplete", "Unchecked", false, "Very short notes that don’t fetch actual marks"],
  ["Videos", true, false, false, false, true, "As available"],
  ["Quizzes, flashcards and mind maps", true, false, false, "If asked", "Varies", false],
  ["Built-in personalised study plan", true, false, false, false, false, false],
  ["Who makes it", `${EDUCATORS.length} named educators, reviewed`, "Your faculty", "A classmate", "AI, unchecked", "Any creator", "Anonymous, unchecked"],
  ["Rewards for studying", true, false, false, false, false, false],
  ["Time for the same score (our estimate)", "1–2 hrs*", "12–15+ hrs", "8+ hrs", "6–8+ hrs", "14+ hrs", "12+ hrs"],
  ["Price a subject", `₹${PRICE.hustler}*`, "Free", "Free", "Free plans", "Free", "₹100+"],
];

export default function Compare() {
  return (
    <>
      <div className="cmpwrap" role="region" aria-label="Comparison table" tabIndex={0}>
        <table className="cmptable">
          <thead>
            <tr>
              <td />
              {SOURCES.map((s) => <th scope="col" key={s}>{s}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, ...cells]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cells.map((c, i) => (
                  <td key={SOURCES[i]}>
                    {c === true ? <Check size={22} strokeWidth={3} role="img" aria-label="Yes" />
                      : c === false ? <Minus size={20} className="no" role="img" aria-label="No" />
                      : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="cmpnote">
        <span className="cmpswipe">Swipe the table to see all. </span>
        *Topper or Last-min Hustler, the same price. The ticks are for Topper. Times are our estimates for one subject, not measured. AI can miss your exam&rsquo;s marking scheme. A subject goes ahead at {TARGET} pre-registrations (else your ₹{DEPOSIT} is refunded), with content by {SEASON.delivery}.
      </p>
    </>
  );
}
