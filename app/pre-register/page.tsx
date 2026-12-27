import { Footer, Header } from "@/components/Chrome";
import PreRegisterClient from "@/components/PreRegisterClient";
import { DEPOSIT, SEASON, TARGET } from "@/content/pricing";

export const metadata = {
  title: `Pre-register for ${SEASON.sessional}`,
  description: `Help us build Paartha for GITAM ${SEASON.sessional} (${SEASON.exam}). Pre-register your subjects for ₹${DEPOSIT} each until ${SEASON.closes}. Subjects with ${TARGET} pre-registrations go ahead; the rest are refunded.`,
  alternates: { canonical: "/pre-register" },
};

export default function PreRegister() {
  return (
    <>
      <Header cta={false} />
      <main className="wrap pr">
        <PreRegisterClient />
      </main>
      <Footer />
    </>
  );
}
