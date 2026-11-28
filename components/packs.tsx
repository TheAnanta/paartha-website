"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus } from "lucide-react";
import { FEATURES } from "@/content/pricing";
import type { Pack } from "@/lib/student";

export const PACKS: Record<Pack, { name: string; tag: string }> = {
  topper: { name: "Topper", tag: "Score full marks" },
  hustler: { name: "Last-min Hustler", tag: "Score well within 1-2 hrs" },
};

/** What a package opens, line for line with the other one. */
export function PackFeatures({ pack }: { pack: Pack }) {
  return (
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
  );
}

/**
 * "Opens in 46:12:09" until `until`, ticking each second (the hours keep counting past a day); without a date, or once it has
 * passed and the package is still closed, says so. `onDone` runs once, when a running count reaches zero.
 */
export function useCountdown(until: string | null | undefined, onDone?: () => void): string {
  const [now, setNow] = useState(() => Date.now());
  const done = useRef(onDone);
  done.current = onDone;
  const end = until ? new Date(until).getTime() : 0;
  useEffect(() => {
    if (!end || end <= Date.now()) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= end) { clearInterval(t); done.current?.(); }
    }, 1000);
    return () => clearInterval(t);
  }, [end]);
  if (!end) return "Awaiting exam date";
  const s = Math.ceil((end - Math.max(now, 0)) / 1000);
  if (s <= 0) return "Not open yet";
  const two = (n: number) => String(n).padStart(2, "0");
  return `Opens in ${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
