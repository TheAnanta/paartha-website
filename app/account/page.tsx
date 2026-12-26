import { Footer, Header } from "@/components/Chrome";
import Stores from "@/components/Stores";

export const metadata = { title: "Your account", robots: { index: false, follow: false } };

/** The app's "Manage account" button opens this address, so it stays while account management is off the website. */
export default function Account() {
  return (
    <>
      <Header />
      <main className="wrap" style={{ paddingBottom: 64 }}>
        <h1 style={{ fontSize: 40, letterSpacing: -1 }}>Your account is in the app</h1>
        <p>You can&rsquo;t manage your account or buy mudras on the website at the moment. Open Paartha to see your profile, courses and mudras.</p>
        <Stores />
      </main>
      <Footer />
    </>
  );
}
