"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { momentFetes } from "@/components/avis/saison";

const PORTRAIT = "(max-aspect-ratio: 4/5)";
function suivreFormat(prevenir: () => void) {
  const m = window.matchMedia(PORTRAIT);
  m.addEventListener("change", prevenir);
  return () => m.removeEventListener("change", prevenir);
}

/**
 * La scène de l'accueil en images, pour les appareils sans vraie carte graphique :
 * les mêmes tableaux que la 3D, photographiés d'avance, qui se fondent l'un dans
 * l'autre au défilement. Chaque image n'est demandée que juste avant de servir.
 * `seuils` : l'avancement à partir duquel chaque tableau s'affiche.
 */
export function Affiches({ etat, seuils }: { etat: React.RefObject<number>; seuils: readonly number[] }) {
  const portrait = useSyncExternalStore(suivreFormat, () => window.matchMedia(PORTRAIT).matches, () => false);
  const [ici, setIci] = useState(0);
  const [vues, setVues] = useState(1); // tableaux demandés jusqu'ici, dans l'ordre

  useEffect(() => {
    let raf = 0;
    const lire = () => {
      raf = 0;
      const s = etat.current ?? 0;
      let i = 0;
      while (i < seuils.length - 1 && s >= seuils[i + 1]) i++;
      setIci(i);
      if (s > 0.02) setVues((v) => Math.max(v, Math.min(seuils.length, i + 2)));
    };
    const surDefile = () => {
      if (!raf) raf = requestAnimationFrame(() => (raf = requestAnimationFrame(lire)));
    };
    surDefile();
    window.addEventListener("scroll", surDefile, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", surDefile);
    };
  }, [etat, seuils]);

  const dossier = `/scene/${momentFetes() ?? "normal"}`;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {seuils.slice(0, vues).map((_, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${portrait}-${i}`}
          src={`${dossier}/${portrait ? "tel" : "pc"}-${i}.webp`}
          alt=""
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover ${portrait ? "object-[50%_15%]" : "object-[68%_50%]"} transition-[opacity,scale] duration-[900ms] ease-out motion-reduce:transition-none`}
          style={{ opacity: i === ici ? 1 : 0, scale: i === ici ? "1" : "1.05" }}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      ))}
    </div>
  );
}
