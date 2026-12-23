import { offre } from "@/lib/payments/offre";
import { currentUser } from "@/lib/supabase/server-client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/** The current offer, and whether this visitor is signed in. Read by the pricing page once it is open. */
export async function GET() {
  const [o, user] = await Promise.all([offre(), isSupabaseConfigured() ? currentUser().catch(() => null) : null]);
  return Response.json({ ...o, signedIn: Boolean(user) }, { headers: { "Cache-Control": "private, no-store" } });
}
