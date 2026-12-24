"use client";

import { useEffect, useRef, useState } from "react";

import { momentFetes, type Moment } from "./saison";

export const CLE_NEIGE = "neige-coupee";

type Dessin = (g: CanvasRenderingContext2D) => void;
const rond =
  (fond: string, bord: string): Dessin =>
  (g) => {
    g.beginPath();
    g.arc(0, 0, 13, 0, 6.283);
    g.fillStyle = fond;
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = bord;
    g.stroke();
  };
/** Un flocon découpé dans du papier plié en six. */
const decoupe =
  (couleur: string): Dessin =>
  (g) => {
    g.strokeStyle = couleur;
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -14);
      g.moveTo(-4, -11.5);
      g.lineTo(0, -8);
      g.lineTo(4, -11.5);
      g.stroke();
      g.restore();
    }
  };
const papier =
  (couleur: string): Dessin =>
  (g) => {
    g.fillStyle = couleur;
    g.fillRect(-5, -9, 10, 18);
  };

/** Ce qui tombe sur chaque site : à Noël, puis à la nouvelle année. */
const MOTIFS: Record<string, { noel: Dessin[]; nouvelan: Dessin[]; tourne?: boolean }> = {
  flocons: { noel: [rond("#fff", "rgba(120,140,175,.55)")], nouvelan: [papier("#ffc247"), papier("#ff7a3d"), papier("#fff2d0")] },
  craie: { noel: [rond("#fff", "rgba(120,140,175,.55)")], nouvelan: [papier("#f2d43d"), papier("#f3efe4"), papier("#3fbf7f")] },
  papier: { noel: [decoupe("#fff"), decoupe("#cfd9ff")], nouvelan: [papier("#c4b5fd"), papier("#ffd76a"), papier("#fff")], tourne: true },
  pastilles: { noel: [rond("#c8433a", "rgba(120,30,25,.35)"), rond("#2f7d57", "rgba(15,60,40,.35)"), rond("#f8f3e6", "rgba(130,110,70,.5)")], nouvelan: [rond("#d9a441", "rgba(120,80,10,.35)"), rond("#f8f3e6", "rgba(130,110,70,.5)"), rond("#14304f", "rgba(10,20,40,.35)")] },
  harmattan: { noel: [rond("#ffd98a", "rgba(214,150,50,.35)")], nouvelan: [rond("#ffe9a8", "rgba(214,150,50,.35)")] },
};

/**
 * Le décor qui tombe sur les pages simples pendant les fêtes : des flocons, ou les
 * petits papiers du métier. Un seul canevas, en pause quand l'onglet est caché,
 * plus discret au milieu de la page pour laisser lire, coupé si le visiteur a
 * demandé moins d'animations, et désactivable depuis le petit compagnon.
 * Sur les pages qui ont une scène 3D, c'est elle qui s'en charge.
 */
export function Neige({ motif = "flocons" }: { motif?: keyof typeof MOTIFS }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [moment, setMoment] = useState<Moment>(null);

  useEffect(() => {
    const lire = () => {
      let coupee = false;
      try {
        coupee = localStorage.getItem(CLE_NEIGE) === "1";
      } catch {}
      const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.scene3d === "1";
      setMoment(coupee || calme ? null : momentFetes());
    };
    lire();
    window.addEventListener("neige-change", lire);
    return () => window.removeEventListener("neige-change", lire);
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!moment || !c) return;
    const g = c.getContext("2d")!;
    const choix = MOTIFS[motif];
    const tourne = choix.tourne || moment === "nouvelan";
    // Chaque motif est dessiné une seule fois, puis simplement posé.
    const modeles = choix[moment].map((d) => {
      const m = document.createElement("canvas");
      m.width = m.height = 32;
      const x = m.getContext("2d")!;
      x.translate(16, 16);
      d(x);
      return m;
    });
    let w = 0, h = 0, dpr = 1;
    type F = { x: number; y: number; r: number; v: number; o: number; p: number; d: number; m: number };
    let flocons: F[] = [];
    const base = motif === "papier" ? 2.4 : motif === "pastilles" ? 1.6 : 0.9;
    const nouveau = (haut = false): F => ({ x: Math.random() * w, y: haut ? -12 - Math.random() * h * 0.2 : Math.random() * h, r: base + Math.random() * base * 2.4, v: 16 + Math.random() * 36, o: 0.4 + Math.random() * 0.5, p: Math.random() * 6.28, d: 8 + Math.random() * 22, m: Math.floor(Math.random() * modeles.length) });
    const taille = () => {
      dpr = window.innerWidth < 640 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      flocons = Array.from({ length: Math.round(w < 640 ? 22 : Math.min(64, Math.max(28, (w * h) / 22000))) }, () => nouveau());
    };
    taille();
    window.addEventListener("resize", taille);
    let raf = 0, avant = performance.now();
    // 30 images par seconde suffisent à ce qui tombe lentement.
    const pas = 1000 / 30 - 2;
    const image = (t: number) => {
      raf = requestAnimationFrame(image);
      if (t - avant < pas) return;
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      for (const f of flocons) {
        f.y += f.v * dt;
        f.x += Math.sin(t / 1000 + f.p) * f.d * dt;
        if (f.y > h + 10) Object.assign(f, nouveau(true));
        // Plus pâle au centre, là où se trouve le texte.
        const bord = Math.abs((2 * f.x) / w - 1);
        g.globalAlpha = f.o * (0.28 + 0.72 * bord * bord);
        const e = (f.r * dpr) / 13;
        if (tourne) {
          const a = f.p + (t / 1000) * (0.3 + (f.d % 5) / 8);
          g.setTransform(Math.cos(a) * e, Math.sin(a) * e, -Math.sin(a) * e, Math.cos(a) * e, f.x * dpr, f.y * dpr);
        } else g.setTransform(e, 0, 0, e, f.x * dpr, f.y * dpr);
        g.drawImage(modeles[f.m], -16, -16);
      }
    };
    const visibilite = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === "visible") {
        avant = performance.now();
        raf = requestAnimationFrame(image);
      }
    };
    // Une fois la page chargée et au repos : jamais avant le premier geste du visiteur.
    const depart = window.setTimeout(visibilite, 1800);
    document.addEventListener("visibilitychange", visibilite);
    return () => {
      window.clearTimeout(depart);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", taille);
      document.removeEventListener("visibilitychange", visibilite);
    };
  }, [moment, motif]);

  if (!moment) return null;
  return <canvas ref={ref} aria-hidden="true" className="neige-fetes" style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 2147483000 }} />;
}
