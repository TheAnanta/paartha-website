// What the home page and the pre-registration page show. The prices, dates and target are enforced by the API
// (backend `services/preregistration.ts`), typed in here: change both together.
export type Pack = "topper" | "hustler";

export const SEASON = { sessional: "Sessional 1", exam: "28 January 2027", closes: "10 January 2027", closesShort: "10 January" };

/** Rupees paid now per subject; it comes off the package price. */
export const DEPOSIT = 20;
/** Pre-registrations a subject needs to go ahead. */
export const TARGET = 100;
export const PRICE: Record<Pack, number> = { topper: 125, hustler: 80 };

export const VIDEO = { maths: "In-depth videos", other: "One-shot video", both: "In-depth maths videos, one-shots for other subjects" };

/** What each package opens. The first line is the videos, worded per subject. */
export const FEATURES: { label: string; hustler: boolean; video?: boolean }[] = [
  { label: VIDEO.both, hustler: false, video: true },
  { label: "Condensed notes", hustler: true },
  { label: "Important questions", hustler: true },
  { label: "Detailed notes", hustler: false },
  { label: "Cheatsheets", hustler: false },
  { label: "Flashcards", hustler: false },
  { label: "Mind maps", hustler: false },
  { label: "Quizzes", hustler: false },
];
