// La façade : les pages publiques, en fichiers fixes, servies par un site statique Render.
// Un site statique ne s'endort jamais. Le serveur (formule gratuite) dort après 15 minutes ;
// la façade le réveille quand un visiteur approche d'une page ou d'un bouton qui a besoin de lui.
//
//   node scripts/facade.mjs            écrit ./facade à partir de .next (après « next build »)
//   node scripts/facade.mjs --regles   affiche les règles à recopier dans render.yaml
//
// Réglages : facade.json (serveur, dynamique, reveil, textes).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const reglages = JSON.parse(readFileSync("facade.json", "utf8"));
const { routes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
const APP = ".next/server/app";
const pages = [];
const fichiers = [];
for (const r of Object.keys(routes)) {
  if (r.startsWith("/_") || reglages.dynamique.some((d) => r === d || r.startsWith(`${d}/`)) || reglages.exclure?.some((x) => r === x || r.startsWith(`${x}/`))) continue;
  const base = join(APP, r === "/" ? "index" : r);
  if (existsSync(`${base}.html`)) pages.push(r);
  else if (existsSync(`${base}.body`)) fichiers.push(r);
}

// Une page calculée par le serveur doit être annoncée dans « dynamique », sinon la façade répondrait 404.
const couvert = (r) => reglages.dynamique.some((d) => r === d || r.startsWith(`${d}/`));
const toutes = Object.values(JSON.parse(readFileSync(".next/app-path-routes-manifest.json", "utf8")));
const familles = new Set(Object.keys(JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8")).dynamicRoutes));
const oubliees = toutes.filter((r) => !r.startsWith("/_") && !routes[r] && !familles.has(r) && !couvert(r));
if (oubliees.length) {
  console.error(`Façade : ces pages ont besoin du serveur et ne sont pas dans facade.json (dynamique) : ${oubliees.join(", ")}`);
  process.exit(1);
}

if (process.argv.includes("--regles")) {
  const l = [];
  const regle = (source, destination) => l.push(`      - type: rewrite\n        source: ${source}\n        destination: ${destination}`);
  regle("/_serveur/*", `${reglages.serveur}/*`);
  regle("/_next/*", `${reglages.serveur}/_next/*`);
  for (const d of reglages.dynamique) {
    regle(d, `${reglages.serveur}${d}`);
    regle(`${d}/*`, `${reglages.serveur}${d}/*`);
  }
  for (const p of pages) if (p !== "/") regle(p, `${p}.html`);
  console.log(l.join("\n"));
  process.exit(0);
}

const sortie = "facade";
rmSync(sortie, { recursive: true, force: true });
mkdirSync(sortie, { recursive: true });
if (existsSync("public")) cpSync("public", sortie, { recursive: true });
cpSync(".next/static", join(sortie, "_next/static"), { recursive: true });
const ecrire = (chemin, contenu) => {
  const f = join(sortie, chemin);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, contenu);
};

const script = readFileSync(new URL("./facade-client.js", import.meta.url), "utf8")
  .replace(/^\/\/.*\n/gm, "")
  .replace("__REGLAGES__", JSON.stringify({ d: reglages.dynamique, r: reglages.reveil ?? [], t: reglages.textes }))
  .replace(/<\//g, "<\\/");
// Tout en haut du <head> : la page doit l'avoir lu avant les scripts de Next.
const poser = (html) => html.replace(/<head([^>]*)>/, (m) => `${m}<script>${script}</script>`);

for (const p of pages) {
  const html = readFileSync(`${join(APP, p === "/" ? "index" : p)}.html`, "utf8");
  // Une page préparée pendant une panne resterait en panne jusqu'au prochain envoi : on garde plutôt l'ancienne façade.
  const panne = !process.env.FACADE_ESSAI && reglages.pannes?.find((x) => html.includes(x));
  if (panne) {
    console.error(`Façade : ${p} contient « ${panne} ». Construction arrêtée, la version en ligne reste en place.`);
    process.exit(1);
  }
  ecrire(p === "/" ? "index.html" : `${p}.html`, poser(html));
}
for (const f of fichiers) ecrire(f, readFileSync(`${join(APP, f)}.body`));
ecrire("404.html", poser(readFileSync(join(APP, "_not-found.html"), "utf8")));
console.log(`Façade : ${pages.length} pages, ${fichiers.length} fichiers.`);
