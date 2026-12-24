import * as THREE from "three";

/**
 * Le moteur des scènes 3D : il appelle `image` au bon rythme et protège la page.
 *  - les programmes graphiques sont préparés en arrière-plan avant la première image ;
 *  - 30 images par seconde sur téléphone, rien quand l'onglet est caché ;
 *  - si l'appareil peine, la définition baisse par paliers, puis la scène ne se
 *    redessine plus qu'au défilement ;
 *  - personne n'a touché la page depuis un moment : la scène se met en pause et
 *    garde sa dernière image (batterie), puis repart au premier geste ;
 *  - si le visiteur a demandé moins d'animations, une image par changement suffit.
 */
const PAUSE_TELEPHONE = 40_000;
const PAUSE_ORDINATEUR = 150_000;

type Reglages = {
  hote: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  petit: boolean;
  reduit: boolean;
  /** L'avancement visé par le défilement. */
  cible: () => number;
  /** Une image : avancement lissé, secondes écoulées depuis la dernière, temps total. */
  image: (s: number, dt: number, t: number) => void;
  /** L'appareil n'y arrive pas : la page prend les images à la place. */
  abandon?: () => void;
  /** Après un changement de taille. */
  cadrer?: (largeur: number, hauteur: number) => void;
};

export function lancerRythme(r: Reglages): () => void {
  const { hote, renderer, scene, camera, petit, reduit } = r;
  const toile = renderer.domElement;
  let densite = Math.min(window.devicePixelRatio || 1, petit ? 1.4 : 1.6);
  const plancher = petit ? 0.8 : 0.7;
  let fige = false; // trop lent : on ne redessine qu'au défilement
  let s = r.cible();
  let t = 0;
  let raf = 0;
  let avant = 0;
  let lent = 0;
  let vues = 0;
  let debuts = 0;
  let fini = false;
  let dernierGeste = performance.now();

  Object.assign(toile.style, { width: "100%", height: "100%", display: "block", opacity: "0", transition: "opacity .7s ease" });
  toile.setAttribute("aria-hidden", "true");
  hote.appendChild(toile);

  const taille = () => {
    const w = hote.clientWidth || window.innerWidth;
    const h = hote.clientHeight || window.innerHeight;
    renderer.setPixelRatio(densite);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    r.cadrer?.(w, h);
    camera.updateProjectionMatrix();
  };

  const dessiner = (dt: number) => {
    // Le suivi du défilement compte en secondes réelles : aussi vif sur un appareil lent.
    s += (r.cible() - s) * (reduit ? 1 : 1 - Math.exp(-dt * 5));
    r.image(s, Math.min(dt, 0.05), t);
    renderer.render(scene, camera);
  };

  const boucle = (maintenant: number) => {
    raf = 0;
    if (fini || document.visibilityState !== "visible") return;
    const ecart = maintenant - avant;
    if (petit && ecart < 30) {
      raf = requestAnimationFrame(boucle);
      return;
    }
    avant = maintenant;
    const dt = Math.min(0.25, ecart / 1000);
    if (!reduit) t += Math.min(dt, 0.05);
    dessiner(dt);
    if (vues++ === 0) toile.style.opacity = "1";
    // Les deux premières images préparent tout ; si les suivantes traînent encore, on n'insiste pas.
    if (vues > 2 && vues <= 7 && !process.env.NEXT_PUBLIC_BANC) {
      debuts += ecart;
      if (vues === 7 && debuts / 5 > 320 && r.abandon) {
        fini = true;
        r.abandon();
        return;
      }
    }
    // Mesure : les vingt premières images ne comptent pas (textures, préparation).
    if (vues > 20 && !process.env.NEXT_PUBLIC_BANC) {
      lent = lent * 0.92 + ecart * 0.08;
      if (lent > (petit ? 48 : 30) && vues % 24 === 0) {
        if (densite > plancher) {
          densite = Math.max(plancher, densite * 0.8);
          taille();
        } else if (lent > 90) fige = true;
      }
    } else lent = petit ? 33 : 17;
    const proche = Math.abs(r.cible() - s) < 0.0015;
    const endormi = maintenant - dernierGeste > (petit ? PAUSE_TELEPHONE : PAUSE_ORDINATEUR);
    if (!((reduit || fige || endormi) && proche)) raf = requestAnimationFrame(boucle);
  };
  const reveiller = () => {
    if (raf || fini) return;
    avant = performance.now() - 16;
    raf = requestAnimationFrame(boucle);
  };
  const geste = () => {
    dernierGeste = performance.now();
    reveiller();
  };
  const surTaille = () => {
    taille();
    reveiller();
  };

  // Prévenir la page : la scène s'occupe elle-même de ce qui tombe.
  document.documentElement.dataset.scene3d = "1";
  window.dispatchEvent(new Event("neige-change"));

  taille();
  window.addEventListener("resize", surTaille);
  const GESTES = ["scroll", "pointerdown", "pointermove", "keydown"] as const;
  for (const g of GESTES) window.addEventListener(g, geste, { passive: true });
  document.addEventListener("visibilitychange", geste);
  // Préparer les programmes graphiques sans bloquer la page, puis commencer.
  r.image(s, 0, 0);
  renderer.compileAsync(scene, camera).then(reveiller, reveiller);

  if (process.env.NEXT_PUBLIC_BANC) {
    // Banc d'essai (jamais dans le site en ligne) : une seule image, à l'avancement voulu.
    Object.assign(window, {
      __image: (temps: number, photo = 0) => {
        fini = true;
        cancelAnimationFrame(raf);
        toile.style.transition = "none";
        toile.style.opacity = "1";
        s = r.cible();
        for (let i = 0; i < 90; i++) r.image(s, 0.05, temps - (90 - i) * 0.05);
        const a = performance.now();
        renderer.render(scene, camera);
        const i = renderer.info.render;
        if (photo) {
          densite = photo;
          taille();
          r.image(s, 0.05, temps);
          renderer.render(scene, camera);
          return toile.toDataURL("image/png");
        }
        return `s=${s.toFixed(2)} appels=${i.calls} triangles=${i.triangles} ${Math.round(performance.now() - a)}ms`;
      },
    });
  }

  return () => {
    fini = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", surTaille);
    for (const g of GESTES) window.removeEventListener(g, geste);
    document.removeEventListener("visibilitychange", geste);
    delete document.documentElement.dataset.scene3d;
    window.dispatchEvent(new Event("neige-change"));
    renderer.dispose();
    toile.remove();
  };
}
