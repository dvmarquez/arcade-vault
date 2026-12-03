// Tipos y utilidades compartidas por servidor y cliente. Los datos viven en
// Supabase y se leen con lib/queries.ts.

export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type NeonColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: NeonColor;
  best: number; // 0 si no hay puntuaciones
  plays: number; // número de puntuaciones guardadas
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // dd/mm/aaaa, vía formatDate
}

export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const satisfies readonly [
  "TODOS",
  ...Category[],
];

const DATE_FORMAT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** dd/mm/aaaa en UTC, para que servidor y cliente pinten la misma fecha. */
export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
