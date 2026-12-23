import type { Metadata } from "next";
import { PricingContent } from "@/components/PricingContent";
import { offre } from "@/lib/payments/offre";

export const metadata: Metadata = {
  title: "Tarifs",
  description:
    "Tools.cm est gratuit au quotidien avec un compte. L'abonnement Pro à 2 000 FCFA par mois lève la limite quotidienne et retire la publicité.",
  alternates: { canonical: "/pricing" },
};

// Prepared ahead of time so the page opens at once, even while the server is
// asleep. Prices and open payment methods live in the database: the page asks
// /api/prix for the current ones as soon as it is open, and checkout always
// charges what the server says, never what the page displayed.
export const revalidate = 300;

export default async function PricingPage() {
  return <PricingContent {...await offre()} />;
}
