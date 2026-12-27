import Link from "next/link";
import MobileMenu from "./MobileMenu";

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "paartha@theananta.in";

export function Header({ cta = true }: { cta?: boolean }) {
  return (
    <header className="site wrap">
      <Link href="/" className="brand">PAARTHA<span>.</span></Link>
      <nav className="navdesk">
        <Link href="/educators">Educators</Link>
        <Link href="/sarathi">Team</Link>
        <Link href="/support">Support</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        {cta && <Link href="/pre-register" className="navcta">Pre-register</Link>}
      </nav>
      <MobileMenu cta={cta} />
    </header>
  );
}

export function Footer() {
  return (
    <footer className="sitefoot">
     <div className="wrap foot">
      <div className="fbrand"><b>PAARTHA<span>.</span></b><small>© {new Date().getFullYear()} Paartha, by the ananta</small></div>
      <div className="flinks">
        <Link href="/sarathi">Team</Link>
        <Link href="/support">Support</Link>
        <Link href="/terms">Terms &amp; Conditions</Link>
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/delete-account">Delete account</Link>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </div>
     </div>
    </footer>
  );
}
