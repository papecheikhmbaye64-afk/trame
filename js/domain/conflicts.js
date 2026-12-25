/** Chevauchements, mise en colonnes des séances simultanées et plages libres. */
import { expand } from './occurrences.js';

export const overlaps = (a, b) => a.date === b.date && a.start < b.end && b.start < a.end;

/** Map clé d'occurrence → occurrences avec lesquelles elle se chevauche. */
export function conflictMap(occs) {
  const map = new Map();
  const byDay = new Map();
  for (const o of occs) {
    if (!byDay.has(o.date)) byDay.set(o.date, []);
    byDay.get(o.date).push(o);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length && list[j].start < list[i].end; j++) {
        if (!map.has(list[i].key)) map.set(list[i].key, []);
        if (!map.has(list[j].key)) map.set(list[j].key, []);
        map.get(list[i].key).push(list[j]);
        map.get(list[j].key).push(list[i]);
      }
    }
  }
  return map;
}

/**
 * Place les séances d'une même journée en colonnes.
 * @returns Map clé → { col, cols }
 */
export function layoutDay(list) {
  const result = new Map();
  const sorted = [...list].sort((a, b) => a.start - b.start || a.end - b.end);
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const colEnds = [];
    for (const o of cluster) {
      let c = colEnds.findIndex((end) => end <= o.start);
      if (c === -1) c = colEnds.length;
      colEnds[c] = o.end;
      result.set(o.key, { col: c, cols: 1 });
    }
    for (const o of cluster) result.get(o.key).cols = colEnds.length;
    cluster = [];
  };
  for (const o of sorted) {
    if (cluster.length && o.start >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    cluster.push(o);
    clusterEnd = Math.max(clusterEnd, o.end);
  }
  if (cluster.length) flush();
  return result;
}

/** Occurrences qui chevaucheraient un créneau candidat. */
export function conflictsWith(data, candidate, opts = {}) {
  return expand(data, candidate.date, candidate.date, { hidden: opts.hidden }).filter(
    (o) => o.key !== candidate.ignoreKey && o.start < candidate.end && candidate.start < o.end,
  );
}

/** Plages libres entre la première et la dernière séance d'une journée. */
export function freeGaps(list, minMinutes = 45) {
  if (list.length < 2) return [];
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const gaps = [];
  let reach = sorted[0].end;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start - reach >= minMinutes) gaps.push({ start: reach, end: sorted[i].start });
    reach = Math.max(reach, sorted[i].end);
  }
  return gaps;
}
