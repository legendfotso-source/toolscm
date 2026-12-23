/** La façade (site statique) appelle cette adresse pour réveiller le serveur avant qu'un visiteur en ait besoin. */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
