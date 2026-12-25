import "server-only";

import { serverClient } from "@/lib/supabase/server-client";

/**
 * The administrator's phone.
 *
 * /admin validates payments, grants unlimited access and lists every
 * customer. Until now an email account was enough to open it: whoever read
 * the owner's mailbox owned the platform. Supabase Auth has the second factor
 * built in (an authenticator app, "TOTP"); this module only asks whether it
 * was used, and recently.
 *
 *  - "to_install": no verified app on this account yet;
 *  - "to_confirm": there is one, but this session has not shown its code in
 *    the last twelve hours;
 *  - "ok": it has.
 */
export type SecondFactor = "ok" | "to_install" | "to_confirm";

const HOURS = 12;

export async function secondFactor(now = Date.now()): Promise<SecondFactor> {
  const client = await serverClient();
  if (!client) return "to_confirm";

  // The token is read once and that same token is what Supabase verifies, so
  // the claims decoded below are claims it has just vouched for.
  const token = (await client.auth.getSession()).data.session?.access_token;
  if (!token) return "to_confirm";
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return "to_confirm";

  if (!(data.user.factors ?? []).some((factor) => factor.status === "verified")) return "to_install";
  return usedRecently(token, now) ? "ok" : "to_confirm";
}

/** Was the app's code given in this session, less than twelve hours ago? */
export function usedRecently(token: string, now: number): boolean {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as {
      aal?: string;
      amr?: Array<{ method?: string; timestamp?: number } | string>;
    };
    if (claims.aal !== "aal2") return false;
    return (claims.amr ?? []).some(
      (entry) => typeof entry === "object" && entry.method === "totp" && (entry.timestamp ?? 0) * 1000 > now - HOURS * 3_600_000,
    );
  } catch {
    return false;
  }
}
