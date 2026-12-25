export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const uid = (prefix = 'x') => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

export function debounce(fn, ms) {
  let t;
  const run = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  run.flush = (...args) => {
    clearTimeout(t);
    fn(...args);
  };
  return run;
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isCoarse = () => window.matchMedia('(pointer: coarse)').matches;

/** Arrondit une valeur au multiple de `step` le plus proche. */
export const snap = (v, step) => Math.round(v / step) * step;

/** Pluriel simple : plural(2, 'séance') → "2 séances" */
export const plural = (n, word, pluralWord = `${word}s`) => `${n} ${n > 1 ? pluralWord : word}`;
