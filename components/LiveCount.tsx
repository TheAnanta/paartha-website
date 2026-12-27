"use client";

import { usePreregistration } from "@/lib/preregistration";

/** "128 students have pre-registered", live. Shows nothing until there is a real number to show. */
export default function LiveCount({ className = "livecount" }: { className?: string }) {
  const { info } = usePreregistration();
  const n = info?.counts.students ?? 0;
  if (n === 0) return null;
  return <p className={className}><i aria-hidden />{n.toLocaleString("en-IN")} {n === 1 ? "student has" : "students have"} pre-registered</p>;
}

/** How close one subject is to going ahead. */
export function SubjectProgress({ n, target }: { n: number; target: number }) {
  if (n === 0) return null; // "0 of 100" on every subject only says that nobody wants it
  const text = n >= target ? `Going ahead · ${n.toLocaleString("en-IN")}` : `${n} of ${target}`;
  return (
    <span className={`pr-prog${n >= target ? " full" : ""}`}>
      <span className="pr-track" aria-hidden><span style={{ width: `${Math.min(100, (n / target) * 100)}%` }} /></span>
      <span>{text}</span>
    </span>
  );
}
