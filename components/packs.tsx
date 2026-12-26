import { Check, Minus } from "lucide-react";
import { FEATURES, type Pack } from "@/content/pricing";

export const PACKS: Record<Pack, { name: string; tag: string }> = {
  topper: { name: "Topper", tag: "Score full marks" },
  hustler: { name: "Last-min Hustler", tag: "Score well within 1-2 hrs" },
};

/** What a package opens, line for line with the other one. `video` words the videos line for one subject. */
export function PackFeatures({ pack, video }: { pack: Pack; video?: string }) {
  return (
    <ul>
      {FEATURES.map((f) => {
        const included = pack === "topper" || f.hustler;
        return (
          <li key={f.label} className={included ? "" : "off"}>
            {included ? <Check size={17} strokeWidth={3} aria-hidden /> : <Minus size={17} aria-hidden />}
            <span>{f.video && video ? video : f.label}<span className="sr">{included ? ", included" : ", not included"}</span></span>
          </li>
        );
      })}
    </ul>
  );
}
