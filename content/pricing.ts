// What the home page and the pre-registration page show. The prices, dates and target are enforced by the API
// (backend `services/preregistration.ts`), typed in here: change both together.
export type Pack = "topper" | "hustler";

export const SEASON = { sessional: "Sessional 1", exam: "28 January 2027", closes: "6 January 2027", closesShort: "6 January", delivery: "20 January" };

/** Rupees paid now per subject; it comes off the package price. */
export const DEPOSIT = 20;
/** Pre-registrations a subject needs to go ahead. */
export const TARGET = 100;
export const PRICE: Record<Pack, number> = { topper: 125, hustler: 80 };

export const VIDEO = { maths: "In-depth videos", other: "One-shot video" };

/** What each package opens. A line with a `subject` applies only to that kind; `short` is its wording once the subject is known. */
export const FEATURES: { label: string; hustler: boolean; subject?: "maths" | "other"; short?: string }[] = [
  { label: "In-depth maths videos", short: "In-depth videos", hustler: false, subject: "maths" },
  { label: "One-shot maths videos", short: "One-shot videos", hustler: true, subject: "maths" },
  { label: "One-shot videos for other subjects", short: "One-shot video", hustler: false, subject: "other" },
  { label: "Condensed notes", hustler: true },
  { label: "Important questions", hustler: true },
  { label: "Detailed notes", hustler: false },
  { label: "Cheatsheets", hustler: false },
  { label: "Flashcards", hustler: false },
  { label: "Mind maps", hustler: false },
  { label: "Quizzes", hustler: false },
];
