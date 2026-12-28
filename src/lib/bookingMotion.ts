/** Durações (ms) da troca entre catálogo e agendamento. */
export const OPEN_MS = 1100;
export const CLOSE_MS = 600;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
