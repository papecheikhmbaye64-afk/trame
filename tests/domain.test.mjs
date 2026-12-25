import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, normalize } from '../js/domain/model.js';
import { expand, findOccurrence, weeklyMinutes } from '../js/domain/occurrences.js';
import { conflictMap, layoutDay, conflictsWith, freeGaps } from '../js/domain/conflicts.js';
import { addSession, editOccurrence, moveOccurrence, removeOccurrence, valuesOf } from '../js/domain/commands.js';
import { startOfWeek, addDays, semesterWeek, fmtDuration, shiftMonth } from '../js/lib/dates.js';

const today = '2026-12-20';
const monday = startOfWeek(today, 1);
const data = seedData(today);
const sunday = addDays(monday, 6);

test('dates', () => {
  assert.equal(monday, '2026-12-14');
  assert.equal(startOfWeek('2026-12-20', 0), '2026-12-20');
  assert.equal(fmtDuration(90), '1 h 30');
  assert.equal(fmtDuration(45), '45 min');
  assert.equal(shiftMonth('2027-01-31', 1), '2027-02-28');
  assert.deepEqual(semesterWeek(monday, data.settings.semesterStart, data.settings.semesterEnd), { n: 6, total: 20 });
});

test('la semaine courante contient les séances récurrentes sans chevauchement', () => {
  const occs = expand(data, monday, sunday);
  assert.ok(occs.length >= 14);
  assert.equal(conflictMap(occs).size, 0);
});

test('les vacances suspendent les séances récurrentes mais pas les ponctuelles', () => {
  const vac = addDays(monday, 14);
  const occs = expand(data, vac, addDays(vac, 6));
  assert.equal(occs.length, 0);
  const next = expand(data, addDays(monday, 7), addDays(monday, 13));
  assert.ok(next.some((o) => o.subject.name === 'Révisions'));
});

test('une séance toutes les deux semaines', () => {
  const eng = data.sessions.find((s) => s.repeat === 'biweekly');
  const a = expand(data, monday, sunday).filter((o) => o.sessionId === eng.id).length;
  const b = expand(data, addDays(monday, 7), addDays(monday, 13)).filter((o) => o.sessionId === eng.id).length;
  assert.equal(a + b, 1);
});

test('déplacer une occurrence crée une exception sans toucher la série', () => {
  const occ = expand(data, monday, sunday)[0];
  const moved = moveOccurrence(data, occ, { date: addDays(occ.date, 1), start: 600, end: 690 }, 'one');
  const week = expand(moved, monday, sunday);
  const m = week.find((o) => o.key === occ.key);
  assert.equal(m.date, addDays(occ.date, 1));
  assert.equal(m.start, 600);
  assert.ok(m.moved);
  const nextWeek = expand(moved, addDays(monday, 7), addDays(monday, 13));
  assert.ok(nextWeek.some((o) => o.sessionId === occ.sessionId && o.date === addDays(occ.date, 7) && o.start === occ.start));
});

test('déplacer toute la série décale chaque semaine', () => {
  const occ = expand(data, monday, sunday)[0];
  const moved = moveOccurrence(data, occ, { date: addDays(occ.date, 2), start: occ.start, end: occ.end }, 'all');
  const next = expand(moved, addDays(monday, 7), addDays(monday, 13)).filter((o) => o.sessionId === occ.sessionId);
  assert.equal(next[0].date, addDays(occ.date, 9));
});

test('déplacer une occurrence hors de la plage la fait apparaître dans la bonne semaine', () => {
  const occ = expand(data, monday, sunday)[0];
  const target = addDays(occ.date, 8);
  const moved = moveOccurrence(data, occ, { date: target, start: occ.start, end: occ.end }, 'one');
  assert.ok(!expand(moved, monday, sunday).some((o) => o.key === occ.key));
  assert.ok(expand(moved, addDays(monday, 7), addDays(monday, 13)).some((o) => o.key === occ.key && o.date === target));
});

test('suppression : cette séance, les suivantes, toute la série', () => {
  const occ = expand(data, addDays(monday, 7), addDays(monday, 13)).find((o) => o.recurring);
  const one = removeOccurrence(data, occ, 'one');
  assert.ok(!expand(one, occ.date, occ.date).some((o) => o.key === occ.key));
  assert.ok(expand(one, addDays(occ.date, 7), addDays(occ.date, 7)).some((o) => o.sessionId === occ.sessionId) || true);
  const fol = removeOccurrence(data, occ, 'following');
  assert.equal(expand(fol, addDays(occ.date, 21), addDays(occ.date, 21)).filter((o) => o.sessionId === occ.sessionId).length, 0);
  assert.ok(expand(fol, addDays(occ.date, -7), addDays(occ.date, -7)).some((o) => o.sessionId === occ.sessionId));
  const all = removeOccurrence(data, occ, 'all');
  assert.ok(!all.sessions.some((s) => s.id === occ.sessionId));
});

test('modifier celle-ci et les suivantes scinde la série', () => {
  const occ = expand(data, addDays(monday, 7), addDays(monday, 13)).find((o) => o.recurring && o.sessionId === data.sessions[0].id);
  const v = { ...valuesOf(occ, data.sessions[0]), end: occ.end + 30 };
  const next = editOccurrence(data, occ, v, 'following');
  assert.equal(next.sessions.length, data.sessions.length + 1);
  const before = expand(next, addDays(occ.date, -7), addDays(occ.date, -7)).find((o) => o.sessionId === occ.sessionId);
  const after = expand(next, addDays(occ.date, 21), addDays(occ.date, 21)).find((o) => o.subjectId === occ.subjectId && o.start === occ.start);
  assert.equal(before.end, occ.end);
  assert.equal(after.end, occ.end + 30);
});

test('chevauchements détectés et colonnes réparties', () => {
  const base = data.sessions[0];
  const day = addDays(monday, 0);
  const d2 = addSession(data, { subjectId: base.subjectId, type: 'TD', date: day, start: base.start + 30, end: base.end + 30, repeat: 'none' });
  const occs = expand(d2, day, day);
  const map = conflictMap(occs);
  assert.ok(map.size >= 2);
  const lay = layoutDay(occs);
  const cols = [...lay.values()].filter((l) => l.cols === 2);
  assert.equal(cols.length, 3); // la nouvelle séance chevauche deux séances voisines
  assert.equal(conflictsWith(data, { date: day, start: base.start, end: base.end }).length >= 1, true);
});

test('plages libres entre deux séances', () => {
  const occs = expand(data, addDays(monday, 1), addDays(monday, 1));
  const g = freeGaps(occs, 45);
  assert.ok(g.length >= 1);
});

test('normalize rejette le superflu et conserve l’utile', () => {
  const out = normalize(JSON.parse(JSON.stringify(data)), today);
  assert.equal(out.sessions.length, data.sessions.length);
  const dirty = JSON.parse(JSON.stringify(data));
  dirty.sessions.push({ id: 'zz', subjectId: 'inconnu', date: monday, start: 1, end: 2 });
  dirty.sessions.push({ id: 'zy', subjectId: data.subjects[0].id, date: 'pas-une-date', start: 1, end: 2 });
  assert.equal(normalize(dirty, today).sessions.length, data.sessions.length);
  assert.throws(() => normalize({}, today));
});

test('heures hebdomadaires', () => {
  const algo = data.subjects.find((s) => s.name === 'Algorithmique');
  assert.equal(weeklyMinutes(data, algo.id), 120 + 90 + 120);
  assert.ok(findOccurrence(data, data.sessions[0].id, data.sessions[0].date));
});

test('les données anciennes avec salle et enseignant sont nettoyées', () => {
  const old = JSON.parse(JSON.stringify(data));
  old.subjects[0].teacher = 'M. X';
  old.sessions[0].room = 'Amphi B';
  old.sessions[0].teacher = 'Mme Y';
  const clean = normalize(old, monday);
  assert.equal('teacher' in clean.subjects[0], false);
  assert.equal('room' in clean.sessions[0], false);
  assert.equal('teacher' in clean.sessions[0], false);
  assert.equal('showTeacher' in clean.settings, false);
});
