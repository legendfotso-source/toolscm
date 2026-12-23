import "server-only";

import { getSettings } from "@/lib/settings";
import { pricesByTier } from "@/lib/payments/plans";
import { notchpayConfigured } from "@/lib/payments/providers/notchpay";
import { campayConfigured } from "@/lib/payments/providers/campay";
import { stripeConfigured } from "@/lib/payments/providers/stripe";

/**
 * What is for sale right now, and which ways to pay are open.
 *
 * Used twice: once to prepare the pricing page ahead of time, once by /api/prix
 * so an open page can correct itself. The second one is the truth.
 */
export async function offre() {
  const settings = await getSettings();
  // A provider counts as available only when it has keys AND payments have
  // been switched on deliberately in /admin. Two locks, because a half-live
  // payment button is worse than none.
  const live = settings.payments_enabled;
  return {
    notchpay: live && notchpayConfigured(),
    campay: live && campayConfigured(),
    stripe: live && stripeConfigured(),
    prices: pricesByTier(settings),
  };
}

export type Offre = Awaited<ReturnType<typeof offre>>;
