import { isIP } from "node:net";

/**
 * Where did this request come from? Two answers, and they are not worth the
 * same:
 *
 *  - `trusted`: the address the last relay saw. Nobody can choose it, but
 *    behind Render's static front several visitors can share one;
 *  - `claimed`: the first address in x-forwarded-for. More precise, and
 *    whatever the caller felt like typing.
 *
 * Limits look at both: tight on the claimed one, loose on the trusted one.
 * Inventing a new address for every request therefore buys nothing any more.
 */
export type Origin = { trusted: string | null; claimed: string | null };

export function originOf(headers: { get(name: string): string | null }): Origin {
  const valid = (v: string | null | undefined) => (v && isIP(v.trim()) ? v.trim() : null);
  const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const header = process.env.IP_ENTETE?.trim() || (process.env.RENDER ? "cf-connecting-ip" : "");
  const trusted = (header ? valid(headers.get(header)) : null) ?? valid(chain.at(-1)) ?? valid(headers.get("x-real-ip"));
  // Off Render there is one relay between us and the visitor: the trusted address is already theirs.
  const claimed = process.env.RENDER ? (valid(chain[0]) ?? trusted) : trusted;
  return { trusted, claimed };
}
