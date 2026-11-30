"use client";

import { useEffect, useRef, useState } from "react";

import { enFetes } from "./saison";

export const CLE_NEIGE = "neige-coupee";

/**
 * La neige des fêtes, sur toutes les pages : des flocons qui tombent sans
 * s'arrêter, au-dessus du contenu mais sans jamais gêner un clic. Légère
 * (un seul canevas, en pause quand l'onglet est caché), coupée si le visiteur
 * a demandé moins d'animations, et désactivable depuis le petit compagnon.
 */
export function Neige() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const lire = () => {
      let coupee = false;
      try {
        coupee = localStorage.getItem(CLE_NEIGE) === "1";
      } catch {}
      setActive(enFetes() && !coupee && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    };
    lire();
    window.addEventListener("neige-change", lire);
    return () => window.removeEventListener("neige-change", lire);
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!active || !c) return;
    const g = c.getContext("2d")!;
    // Un flocon modèle : blanc bordé d'un léger gris bleu, visible sur fond sombre comme sur fond clair.
    const flocon = document.createElement("canvas");
    flocon.width = flocon.height = 16;
    const fg = flocon.getContext("2d")!;
    fg.beginPath();
    fg.arc(8, 8, 6.6, 0, 6.283);
    fg.fillStyle = "#fff";
    fg.fill();
    fg.lineWidth = 1.4;
    fg.strokeStyle = "rgba(120,140,175,0.6)";
    fg.stroke();
    let w = 0, h = 0, dpr = 1;
    type F = { x: number; y: number; r: number; v: number; o: number; p: number; d: number };
    let flocons: F[] = [];
    const nouveau = (haut = false): F => ({ x: Math.random() * w, y: haut ? -10 - Math.random() * h * 0.2 : Math.random() * h, r: 0.8 + Math.random() * 2.4, v: 18 + Math.random() * 42, o: 0.35 + Math.random() * 0.5, p: Math.random() * 6.28, d: 8 + Math.random() * 22 });
    const taille = () => {
      // Des flocons flous ne gagnent rien à la haute définition : 1 pixel par point sur téléphone.
      dpr = window.innerWidth < 640 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Moins de flocons sur téléphone : la même impression, moitié moins de travail.
      const n = Math.round(w < 640 ? 32 : Math.min(90, Math.max(36, (w * h) / 16000)));
      flocons = Array.from({ length: n }, () => nouveau());
    };
    taille();
    window.addEventListener("resize", taille);
    let raf = 0, avant = performance.now();
    // Sur téléphone, 30 images par seconde suffisent à des flocons qui tombent
    // lentement, et libèrent la moitié du temps de calcul pour la page.
    const pas = w < 640 ? 1000 / 30 - 2 : 0;
    const image = (t: number) => {
      if (t - avant < pas) {
        raf = requestAnimationFrame(image);
        return;
      }
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      g.clearRect(0, 0, w, h);
      for (const f of flocons) {
        f.y += f.v * dt;
        f.x += Math.sin(t / 1000 + f.p) * f.d * dt;
        if (f.y > h + 8) Object.assign(f, nouveau(true));
        // Le flocon est dessiné une seule fois (voir `flocon`), puis simplement posé :
        // tracer et remplir 100 cercles à chaque image coûtait l'essentiel du temps.
        g.globalAlpha = Math.min(1, f.o + 0.1);
        const d = f.r * 2 + 1.6;
        g.drawImage(flocon, f.x - d / 2, f.y - d / 2, d, d);
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(image);
    };
    const visibilite = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === "visible") {
        avant = performance.now();
        raf = requestAnimationFrame(image);
      }
    };
    // La neige commence une fois la page chargée et au repos : elle ne doit
    // jamais retarder l'affichage ni le premier geste du visiteur.
    const depart = window.setTimeout(() => {
      avant = performance.now();
      raf = requestAnimationFrame(image);
    }, 1800);
    document.addEventListener("visibilitychange", visibilite);
    return () => {
      window.clearTimeout(depart);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", taille);
      document.removeEventListener("visibilitychange", visibilite);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={ref} aria-hidden="true" className="neige-fetes" style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 2147483000 }} />;
}
