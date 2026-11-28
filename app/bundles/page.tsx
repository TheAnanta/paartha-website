import BundlesClient from "@/components/BundlesClient";
import { Footer, Header } from "@/components/Chrome";

export const metadata = { title: "Bundles", robots: { index: false, follow: false } };

export default function Bundles() {
  return (
    <>
      <Header cta={false} />
      <main className="wrap">
        <BundlesClient />
      </main>
      <Footer />
    </>
  );
}
