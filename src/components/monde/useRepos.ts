import { useEffect, useState } from "react";

/**
 * Vrai une fois la page affichée et au repos : le texte et les boutons d'abord,
 * la 3D ensuite.
 */
export function useRepos(): boolean {
  const [repos, setRepos] = useState(false);
  useEffect(() => {
    const go = () => setRepos(true);
    let minuteur = 0;
    const lancer = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(go, { timeout: 1500 });
      else minuteur = window.setTimeout(go, 350);
    };
    if (document.readyState === "complete") lancer();
    else window.addEventListener("load", lancer, { once: true });
    return () => {
      window.clearTimeout(minuteur);
      window.removeEventListener("load", lancer);
    };
  }, []);
  return repos;
}
