"use client";

import { GoogleAuthProvider, signInWithPopup, signOut, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";

export const GITAM_ONLY = "Use your @student.gitam.edu or @gitam.in account.";

/** Only these two exact domains. The API checks the same thing again. */
export const isGitamEmail = (email: string | null | undefined) => /^[^@\s]+@(student\.gitam\.edu|gitam\.in)$/i.test(email ?? "");

/** Pre-registration: students who joined in 2023 are on @gitam.in, everyone else on @student.gitam.edu. */
export const domainFor = (roll: string) => (roll.startsWith("2023") ? "gitam.in" : "student.gitam.edu");
export const onDomain = (email: string | null | undefined, domain: string) => !!email?.toLowerCase().endsWith(`@${domain}`);

/**
 * Google sign-in for GITAM accounts. Call it straight from a click, before awaiting anything, or the browser blocks the pop-up.
 * `hint` is the email to pre-fill, when the roll number told us it. `domain` narrows the chooser to one GITAM domain.
 * Returns null when the visitor closed the window; throws an Error whose message can be shown as it is.
 */
export async function signInWithGitam(hint?: string, domain?: string): Promise<User | null> {
  const google = new GoogleAuthProvider();
  // Without a hint, show the chooser: most students are also signed in to a personal account.
  google.setCustomParameters({ ...(hint ? { login_hint: hint } : { prompt: "select_account" }), ...(domain ? { hd: domain } : {}) });
  let user: User;
  try {
    user = (await signInWithPopup(auth, google)).user;
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    if (code === "auth/popup-blocked") throw new Error("Your browser blocked the sign-in window. Allow pop-ups for this site and try again.");
    throw new Error(`We couldn't sign you in. Please try again. (${code})`);
  }
  if (isGitamEmail(user.email)) return user;
  await signOut(auth);
  throw new Error(`${user.email} isn't a GITAM account. ${GITAM_ONLY}`);
}
