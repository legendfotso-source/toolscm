import { useSyncExternalStore } from "react";

/** La période des fêtes : du 20 novembre au 6 janvier inclus. */
export function enFetes(d = new Date()): boolean {
  const m = d.getMonth(); // 0 = janvier
  const j = d.getDate();
  return (m === 10 && j >= 20) || m === 11 || (m === 0 && j <= 6);
}

/** « noel » jusqu'au 28 décembre, puis « nouvelan » (or, blanc, feux d'artifice). Rien le reste de l'année. */
export type Moment = "noel" | "nouvelan" | null;
export function momentFetes(d = new Date()): Moment {
  if (!enFetes(d)) return null;
  return d.getMonth() === 0 || (d.getMonth() === 11 && d.getDate() >= 29) ? "nouvelan" : "noel";
}

/** L'année fêtée : 2027 dès le mois de décembre 2026. */
export function anneeFetee(d = new Date()): number {
  return d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1;
}

const rien = () => () => {};

/**
 * Le décor des fêtes dépend de la date du visiteur, pas de celle où la page a été
 * construite : rien côté serveur, le décor arrive une fois la page affichée.
 */
export function useFetes(): boolean {
  return useSyncExternalStore(rien, () => enFetes(), () => false);
}
export function useMoment(): Moment {
  return useSyncExternalStore<Moment>(rien, () => momentFetes(), () => null);
}
