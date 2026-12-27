import type { NextConfig } from "next";

const config: NextConfig = {
  // The app's legal screens load `<LEGAL_BASE_URL>/terms.html` and `/privacy.html`; serve those from the same live pages, chromeless.
  async redirects() {
    return [
      { source: "/tools/note-sheets", destination: "/tools/note-sheets/index.html", permanent: false },
      // The shop is off the website during pre-registration; temporary, so browsers don't remember it once the shop is back.
      ...["/courses", "/cart", "/bundles"].map((source) => ({ source, destination: "/pre-register", permanent: false })),
    ];
  },
  async rewrites() {
    return [
      { source: "/terms.html", destination: "/terms?embed=1" },
      { source: "/privacy.html", destination: "/privacy?embed=1" },
    ];
  },
};
export default config;
