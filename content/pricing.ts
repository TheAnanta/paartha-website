// What the home page's price card shows. These are the API's prices (backend `services/packages.ts` and the `Pricing` table), typed
// in here: change both together, and change `SEASON` when the sessional switch moves.
export type Pack = "topper" | "hustler";
export type Year = "first" | "other";
export const SIZES = [1, 2, 3, 4] as const;
export type Size = (typeof SIZES)[number];

export const SEASON = { sessional: "Sessional 2", units: "3–5", previewUnit: 3 };

/** One subject on its own. */
export const SINGLE: Record<Pack, number> = { topper: 125, hustler: 80 };

/** A bundle of 2, 3 or 4 subjects. First-year prices apply when every subject in the bundle is first-year. */
export const BUNDLES: Record<Year, Record<Pack, Record<Exclude<Size, 1>, number>>> = {
  first: { topper: { 2: 200, 3: 240, 4: 320 }, hustler: { 2: 125, 3: 150, 4: 200 } },
  other: { topper: { 2: 220, 3: 320, 4: 400 }, hustler: { 2: 140, 3: 200, 4: 250 } },
};

/** What each package opens, in the order the app lists it. */
export const FEATURES: { label: string; hustler: boolean }[] = [
  { label: "Condensed notes", hustler: true },
  { label: "Important questions", hustler: true },
  { label: "Detailed notes", hustler: false },
  { label: "Cheatsheets", hustler: false },
  { label: "Flashcards", hustler: false },
  { label: "Mind maps", hustler: false },
  { label: "Quizzes", hustler: false },
];
