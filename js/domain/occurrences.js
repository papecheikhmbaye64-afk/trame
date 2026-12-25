/**
 * Déploie les séances (ponctuelles ou récurrentes) en occurrences datées sur une plage.
 * Fonctions pures : aucune dépendance à l'interface.
 */
import { addDays, fromNum, toNum } from '../lib/dates.js';

export const STEP = { weekly: 7, biweekly: 14 };

/** Jours couverts par une période qui suspend les séances récurrentes. */
export function suspendedDays(periods, from, to) {
  const set = new Set();
  for (const p of periods) {
    if (!p.suspends || p.end < from || p.start > to) continue;
    const a = Math.max(toNum(p.start), toNum(from));
    const b = Math.min(toNum(p.end), toNum(to));
    for (let n = a; n <= b; n++) set.add(fromNum(n));
  }
  return set;
}

function make(session, subject, date, origDate, exc) {
  const e = exc || {};
  return {
    key: `${session.id}@${origDate}`,
    sessionId: session.id,
    subjectId: session.subjectId,
    subject,
    date,
    origDate,
    start: e.start ?? session.start,
    end: e.end ?? session.end,
    type: e.type ?? session.type,
    recurring: session.repeat !== 'none',
    moved: Boolean(exc),
  };
}

const byTime = (a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.end - b.end || a.key.localeCompare(b.key);

/**
 * Occurrences entre `from` et `to` inclus.
 * @param opts.hidden Set d'identifiants de matières à ignorer
 */
export function expand(data, from, to, opts = {}) {
  const out = [];
  const subjects = new Map(data.subjects.map((s) => [s.id, s]));
  const suspended = suspendedDays(data.periods, from, to);
  const lo = toNum(from);
  const hi = toNum(to);

  for (const s of data.sessions) {
    if (opts.hidden?.has(s.subjectId)) continue;
    const subject = subjects.get(s.subjectId);
    if (s.repeat === 'none') {
      if (s.date >= from && s.date <= to) out.push(make(s, subject, s.date, s.date, null));
      continue;
    }
    const step = STEP[s.repeat];
    const exc = s.exceptions || {};
    const anchor = toNum(s.date);
    const last = Math.min(hi, s.until ? toNum(s.until) : Infinity);
    const k = lo > anchor ? Math.ceil((lo - anchor) / step) : 0;
    for (let n = anchor + k * step; n <= last; n += step) {
      const d = fromNum(n);
      if (exc[d] || suspended.has(d)) continue;
      out.push(make(s, subject, d, d, null));
    }
    for (const [orig, e] of Object.entries(exc)) {
      if (e.cancelled) continue;
      const d = e.date || orig;
      if (d >= from && d <= to) out.push(make(s, subject, d, orig, e));
    }
  }
  return out.sort(byTime);
}

/** Retrouve une occurrence à partir de sa séance et de sa date d'origine. */
export function findOccurrence(data, sessionId, origDate) {
  const s = data.sessions.find((x) => x.id === sessionId);
  if (!s) return null;
  const subject = data.subjects.find((x) => x.id === s.subjectId);
  if (s.repeat === 'none') return s.date === origDate ? make(s, subject, s.date, s.date, null) : null;
  const e = s.exceptions?.[origDate];
  if (e?.cancelled) return null;
  if (e) return make(s, subject, e.date || origDate, origDate, e);
  const step = STEP[s.repeat];
  const diff = toNum(origDate) - toNum(s.date);
  if (diff < 0 || diff % step !== 0 || (s.until && origDate > s.until)) return null;
  return make(s, subject, origDate, origDate, null);
}

export const occurrenceFromKey = (data, key) => {
  const i = key.lastIndexOf('@');
  return findOccurrence(data, key.slice(0, i), key.slice(i + 1));
};

/** Dernière date (incluse) à laquelle une série produit des occurrences, ou null si illimitée. */
export const seriesEnd = (s) => (s.repeat === 'none' ? s.date : s.until || null);

/** Heures hebdomadaires moyennes d'une matière (séances ponctuelles exclues). */
export function weeklyMinutes(data, subjectId) {
  let total = 0;
  for (const s of data.sessions) {
    if (s.subjectId !== subjectId || s.repeat === 'none') continue;
    total += (s.end - s.start) / (s.repeat === 'weekly' ? 1 : 2);
  }
  return Math.round(total);
}

export { addDays };
