import Link from "next/link";
import { Footer, Header } from "@/components/Chrome";
import Stores from "@/components/Stores";
import Strip from "@/components/Strip";
import FaqList from "@/components/FaqList";
import Educators from "@/components/Educators";
import { ArrowRight, BookOpenCheck, CalendarCheck, Check, ClipboardCheck, FileText, ListChecks, Network, Play, Sparkles, Zap } from "lucide-react";
import { FAQ } from "@/content/faq";
import "./home.css";
import Compare from "@/components/Compare";
import PriceCard from "@/components/PriceCard";
import LiveCount from "@/components/LiveCount";
import { DEPOSIT, SEASON, TARGET } from "@/content/pricing";
import { DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

export const metadata = {
  title: { absolute: "Paartha (Partha): GITAM exam prep app for notes, important questions and quizzes" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
};

const inside = [
  { t: "Videos", I: Play, d: "In-depth and one-shot for maths, one-shot for other subjects." },
  { t: "Notes", I: FileText, d: "Exam-focused, read page by page, with bookmarks." },
  { t: "Important questions", I: ListChecks, d: "Grouped by marks, with model answers." },
  { t: "Cheatsheets and flashcards", I: Zap, d: "For the night before the exam." },
  { t: "Quizzes", I: ClipboardCheck, d: "Five fresh questions each attempt, graded straight away." },
  { t: "Mind maps", I: Network, d: "See how topics connect; tap one for its definition." },
  { t: "Study plan", I: CalendarCheck, d: "A week plan that puts the best resources first." },
];

export default function Home() {
  // The pre-registration questions, plus the two about the app that a new visitor asks most.
  const faq = FAQ.flatMap((g) => g.items.filter((i) => g.group === "Pre-registration" || i.q === "What is in a course?" || i.q === "What are mudras?"));
  const ld = [
    { "@context": "https://schema.org", "@type": "Organization", name: "the ananta", url: "https://theananta.in", brand: { "@type": "Brand", name: SITE_NAME }, logo: `${SITE_URL}/og_image.png` },
    { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, alternateName: ["Partha", "Paartha app", "Paartha exam prep"], url: SITE_URL, inLanguage: "en-IN" },
    {
      "@context": "https://schema.org", "@type": "SoftwareApplication", name: SITE_NAME, alternateName: ["Partha", "Paartha exam prep"], applicationCategory: "EducationalApplication",
      operatingSystem: "Android, iOS, macOS, Windows", description: DESCRIPTION, url: SITE_URL, image: `${SITE_URL}/og_image.png`,
      audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: "GITAM engineering students" },
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Header />
      <main className="hv">
        <section className="herox">
          <div className="wrap herogrid">
            <div className="hcopy">
              <p className="kicker"><Sparkles size={16} aria-hidden /> Exam prep for engineering students</p>
              <h1>Know what to study next. <em>Even the night before.</em></h1>
              <ul className="ticks">
                <li><Check size={20} strokeWidth={3} aria-hidden /> Ace the sessional or clear a backlog</li>
                <li><Check size={20} strokeWidth={3} aria-hidden /> Notes, important questions, cheatsheets and quizzes for every unit</li>
                <li><Check size={20} strokeWidth={3} aria-hidden /> A study plan built around your exam dates</li>
                <li><Check size={20} strokeWidth={3} aria-hidden /> Written for your university syllabus, by students who&rsquo;ve been through it</li>
              </ul>
              <div className="ctas">
                <Link className="big yellow" href="/pre-register">Pre-register for ₹{DEPOSIT}</Link>
                <a className="big ghostw" href="#download">Get the app</a>
              </div>
              <LiveCount className="livecount hlive" />
              <p className="fine">{SEASON.sessional} is on {SEASON.exam}. Pre-registration closes {SEASON.closes}. For GITAM students.</p>
            </div>
            <div className="hart">
              {/* <div className="blob" aria-hidden /> */}
              <img src="/home/hero_study.png" alt="Three Paartha students surrounded by books and loose papers the night before an exam" width={747} height={1000} />
              <span className="hchip c1"><BookOpenCheck size={18} aria-hidden /> Exam tomorrow, 9 AM</span>
              <span className="hchip c2 ok"><Check size={18} strokeWidth={3} aria-hidden /> Important questions, ready</span>
            </div>
          </div>
        </section>

        <section className="sec pcwide" id="pricing">
          <PriceCard />
        </section>

        <section className="wrap sec">
          <h2 className="h2">What is inside every unit</h2>
          <ul className="inlist">
            {inside.map(({ t, d, I }) => (
              <li key={t}><I size={24} strokeWidth={2.2} aria-hidden /><div><b>{t}</b><span>{d}</span></div></li>
            ))}
          </ul>
        </section>

        <section className="wrap sec" id="compare">
          <h2 className="h2">Built to get you marks</h2>
          <p className="sub">Important questions grouped by marks, with model answers, so your time goes where the marks are.</p>
          <Compare />
        </section>

        <section className="yband">
          <div className="wrap">
            <h2 className="h2">See it in action</h2>
            <p className="sub">Real screens from the app.</p>
            <Strip images={[1, 2, 3, 4, 5, 6].map((n) => `/home/slide_${n}.webp`)} />
          </div>
        </section>

        <section className="wrap sec" id="educators">
          <h2 className="h2">Meet our Educators</h2>
          <p className="sub">Every course is written and reviewed by students who have been through these exact courses, so it comes from people who know the exam, not from a template.</p>
          <Educators />
          <Link className="seeall" href="/educators">See all educators →</Link>
        </section>

        <section className="wrap sec faqx">
          <h2 className="h2">Questions, answered</h2>
          <div className="faqrow">
            <FaqList items={faq} />
            <img className="side" src="/home/faq.webp" alt="" loading="lazy" />
          </div>
          <p className="fine dk">More on the <Link href="/support">support page</Link>.</p>
        </section>

        <section className="dl" id="download">
          <div className="wrap">
            <h2>Download Paartha</h2>
            <p>Your partner for exam success.</p>
            <Stores light />
            <div className="scene">
              <span className="bub b1">Exam tomorrow, 9 AM</span>
              <span className="bub b2">Where do I even start?</span>
              <span className="bub b3 ok">Important questions, by marks</span>
              <span className="bub b4 ok">The cheatsheet is ready</span>
              <img className="sceneimg" src="/home/scene.webp" alt="Six friends cramming the night before an exam, relieved as Paartha shows them what to study and a mudra shines above them" width={1600} height={900} loading="lazy" />
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <Link className="botbar" href="/pre-register" aria-label={`Help us build Paartha for ${SEASON.sessional}. Secure your subjects now: pre-register for ₹${DEPOSIT}`}>
        <span className="botbar-window" aria-hidden><span className="botbar-track">
          {[0, 1].map((half) => (
            <span className="botbar-half" key={half}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span className="botbar-item" key={i}>Help us build Paartha for {SEASON.sessional} | Secure your subjects now <ArrowRight size={16} /></span>
              ))}
            </span>
          ))}
        </span></span>
        <span className="botbar-cta" aria-hidden>Pre-register · ₹{DEPOSIT}</span>
      </Link>
    </>
  );
}
