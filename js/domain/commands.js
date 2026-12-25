/**
 * Commandes : fonctions pures (données → nouvelles données), sans effet de bord.
 * Toute modification de l'emploi du temps passe par ici, ce qui rend la logique testable
 * indépendamment de l'interface.
 *
 * Portée d'une modification sur une série : 'one' (cette séance), 'following' (celle-ci et les suivantes), 'all'.
 */
import { addDays, diffDays } from '../lib/dates.js';
import { uid } from '../lib/util.js';
import { STEP } from './occurrences.js';

const FIELDS = ['date', 'start', 'end', 'type'];

const replaceSession = (data, session) => ({ ...data, sessions: data.sessions.map((s) => (s.id === session.id ? session : s)) });
const shiftKeys = (obj, delta) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [addDays(k, delta), v]));

/** Valeurs de formulaire décrivant une occurrence. */
export function valuesOf(occ, session) {
  return {
    subjectId: occ.subjectId,
    type: occ.type,
    date: occ.date,
    start: occ.start,
    end: occ.end,
    repeat: session.repeat,
    until: session.until,
  };
}

function cleanValues(v) {
  return {
    subjectId: v.subjectId,
    type: v.type,
    date: v.date,
    start: v.start,
    end: v.end,
    repeat: v.repeat || 'none',
    until: v.repeat && v.repeat !== 'none' ? v.until || null : null,
  };
}

export function addSession(data, values, id = uid('s')) {
  const v = cleanValues(values);
  return { ...data, sessions: [...data.sessions, { id, ...v, exceptions: {} }] };
}

export function editOccurrence(data, ref, values, scope = 'one') {
  const s = data.sessions.find((x) => x.id === ref.sessionId);
  if (!s) return data;
  const v = cleanValues(values);

  if (s.repeat === 'none') return replaceSession(data, { id: s.id, ...v, exceptions: {} });

  if (scope === 'following' && ref.origDate <= s.date) scope = 'all';

  if (scope === 'all') {
    if (v.repeat === 'none') return replaceSession(data, { id: s.id, ...v, exceptions: {} });
    const delta = diffDays(v.date, ref.date);
    const date = addDays(s.date, delta);
    const keepExceptions = v.repeat === s.repeat;
    return replaceSession(data, {
      ...s,
      ...v,
      date,
      until: v.until && v.until < date ? date : v.until,
      exceptions: keepExceptions ? shiftKeys(s.exceptions, delta) : {},
    });
  }

  if (scope === 'following') {
    const delta = diffDays(v.date, ref.date);
    const head = {};
    const tail = {};
    for (const [k, e] of Object.entries(s.exceptions || {})) (k >= ref.origDate ? tail : head)[k] = e;
    const shortened = { ...s, until: addDays(ref.origDate, -STEP[s.repeat]), exceptions: head };
    const created = {
      id: uid('s'),
      ...v,
      date: addDays(ref.origDate, delta),
      until: v.repeat === 'none' ? null : v.until ?? s.until,
      exceptions: v.repeat === s.repeat ? shiftKeys(tail, delta) : {},
    };
    return { ...data, sessions: [...data.sessions.map((x) => (x.id === s.id ? shortened : x)), created] };
  }

  // 'one' : on ne stocke que ce qui diffère de la série.
  const base = { date: ref.origDate, start: s.start, end: s.end, type: s.type };
  const override = {};
  for (const f of FIELDS) if (v[f] !== base[f]) override[f] = v[f];
  const exceptions = { ...s.exceptions };
  if (Object.keys(override).length) exceptions[ref.origDate] = override;
  else delete exceptions[ref.origDate];
  return replaceSession(data, { ...s, exceptions });
}

/** Déplacement ou redimensionnement d'une occurrence vers un nouveau créneau. */
export function moveOccurrence(data, occ, slot, scope = 'one') {
  const s = data.sessions.find((x) => x.id === occ.sessionId);
  if (!s) return data;
  const values = { ...valuesOf(occ, s), ...slot };
  return editOccurrence(data, occ, values, scope);
}

export function removeOccurrence(data, ref, scope = 'one') {
  const s = data.sessions.find((x) => x.id === ref.sessionId);
  if (!s) return data;
  const dropSession = { ...data, sessions: data.sessions.filter((x) => x.id !== s.id) };
  if (s.repeat === 'none') return dropSession;
  if (scope === 'following' && ref.origDate <= s.date) scope = 'all';
  if (scope === 'all') return dropSession;
  if (scope === 'following') {
    const exceptions = Object.fromEntries(Object.entries(s.exceptions || {}).filter(([k]) => k < ref.origDate));
    return replaceSession(data, { ...s, until: addDays(ref.origDate, -STEP[s.repeat]), exceptions });
  }
  return replaceSession(data, { ...s, exceptions: { ...s.exceptions, [ref.origDate]: { cancelled: true } } });
}

/* Matières */
export const addSubject = (data, subject) => ({ ...data, subjects: [...data.subjects, { id: uid('m'), code: '', types: ['CM', 'TD', 'TP'], ...subject }] });
export const updateSubject = (data, id, patch) => ({ ...data, subjects: data.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
export const removeSubject = (data, id) => ({
  ...data,
  subjects: data.subjects.filter((s) => s.id !== id),
  sessions: data.sessions.filter((s) => s.subjectId !== id),
});

/* Périodes */
export const savePeriod = (data, period) =>
  data.periods.some((p) => p.id === period.id)
    ? { ...data, periods: data.periods.map((p) => (p.id === period.id ? period : p)) }
    : { ...data, periods: [...data.periods, period] };
export const removePeriod = (data, id) => ({ ...data, periods: data.periods.filter((p) => p.id !== id) });

export const updateSettings = (data, patch) => ({ ...data, settings: { ...data.settings, ...patch } });
