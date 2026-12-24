import { useCallback, useEffect, useState } from "react";

/** Peu de mémoire, peu de cœurs, ou économie de données demandée. */
function appareilModeste() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true;
}

/**
 * Une vraie carte graphique ? Sans elle, le processeur dessine la 3D tout seul
 * et la page se fige plusieurs secondes : mieux vaut les images.
 */
function carteGraphique() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const nom = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/basic render|swiftshader|llvmpipe|softpipe|software/i.test(nom);
  } catch {
    return false;
  }
}

export type ModeScene = "attente" | "3d" | "affiches";

/**
 * Ce que l'accueil montre derrière le texte. D'abord rien : le texte et les
 * boutons passent en premier. Puis, une fois la page au repos, la scène 3D, ou
 * ses images si l'appareil n'est pas taillé pour elle.
 */
export function useScene(): { mode: ModeScene; renoncer: () => void } {
  const [mode, setMode] = useState<ModeScene>("attente");
  const renoncer = useCallback(() => setMode("affiches"), []);
  useEffect(() => {
    const choisir = () => setMode(process.env.NEXT_PUBLIC_BANC || (!appareilModeste() && carteGraphique()) ? "3d" : "affiches");
    let minuteur = 0;
    const lancer = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(choisir, { timeout: 1500 });
      else minuteur = window.setTimeout(choisir, 350);
    };
    if (document.readyState === "complete") lancer();
    else window.addEventListener("load", lancer, { once: true });
    return () => {
      window.clearTimeout(minuteur);
      window.removeEventListener("load", lancer);
    };
  }, []);
  return { mode, renoncer };
}
