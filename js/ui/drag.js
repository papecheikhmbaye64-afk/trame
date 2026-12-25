/**
 * Gestes sur la grille horaire : déplacement, redimensionnement, création au tap et clavier.
 *
 * - Souris : le déplacement démarre après quelques pixels de mouvement.
 * - Tactile / stylet : appui long pour saisir (le défilement reste libre), poignées de redimensionnement immédiates.
 * - Un simple tap ouvre le menu de la séance, un double tap ouvre le formulaire.
 * - Un tap sur une zone vide propose de créer une séance à cet horaire.
 */
import { clamp, snap } from '../lib/util.js';
import { fmtTime } from '../lib/dates.js';
import { conflictsWith } from '../domain/conflicts.js';
import { popoverRecentlyClosed } from './overlays.js';

const TAP_SLOP = 8;
const MOUSE_SLOP = 5;
const LONG_PRESS = 260;
const DOUBLE_TAP = 340;

export function attachInteractions(root, api) {
  const scroller = root.querySelector('.tg-scroll');
  const canvas = root.querySelector('.tg-canvas');
  const cols = [...root.querySelectorAll('.tg-col')];
  let gesture = null;
  let raf = 0;
  let lastTap = { key: null, t: 0 };
  let lastPointerType = 'mouse';

  /* ----------------------------------------------------------- Géométrie */
  const geometry = () => {
    const cr = canvas.getBoundingClientRect();
    return { cr, rects: cols.map((c) => c.getBoundingClientRect()), hourPx: (cr.height / (api.d1 - api.d0)) * 60 };
  };
  const pointToSlot = (x, y, g) => {
    let idx = g.rects.findIndex((r) => x >= r.left && x < r.right);
    if (idx < 0) idx = x < g.rects[0].left ? 0 : g.rects.length - 1;
    return { idx, min: api.d0 + ((y - g.cr.top) / g.hourPx) * 60 };
  };

  /* --------------------------------------------------------------- Rendu */
  const setTimes = (el, start, end) => {
    el.style.setProperty('--s', start);
    el.style.setProperty('--e', end);
    const full = el.querySelector('.t-full');
    const short = el.querySelector('.t-short');
    if (full) full.textContent = `${fmtTime(start)} – ${fmtTime(end)}`;
    if (short) short.textContent = fmtTime(start);
  };

  function ensureTag(el) {
    let tag = el.querySelector('.drag-tag');
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'drag-tag';
      el.append(tag);
    }
    return tag;
  }

  function showConflict(el, target, occ) {
    const clashes = conflictsWith(api.getData(), { ...target, ignoreKey: occ.key }, { hidden: api.hidden() });
    el.classList.toggle('is-conflict', clashes.length > 0);
    const tag = ensureTag(el);
    const range = `${fmtTime(target.start)} – ${fmtTime(target.end)}`;
    tag.textContent = clashes.length ? `${range}  Chevauche ${clashes[0].subject?.name || 'une séance'}` : range;
    tag.classList.toggle('is-alert', clashes.length > 0);
  }

  /* -------------------------------------------------------------- Départ */
  function beginDrag() {
    if (!gesture || gesture.active) return;
    clearTimeout(gesture.timer);
    gesture.active = true;
    gesture.mode = 'drag';
    const g = geometry();
    const { min } = pointToSlot(gesture.x, gesture.y, g);
    gesture.grab = min - gesture.occ.start;
    const ghost = gesture.el.cloneNode(true);
    ghost.removeAttribute('data-key');
    ghost.removeAttribute('tabindex');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.classList.remove('is-selected', 'fx-add', 'fx-touch');
    ghost.classList.add('is-ghost');
    ghost.style.setProperty('--col', 0);
    ghost.style.setProperty('--cols', 1);
    gesture.ghost = ghost;
    gesture.target = { date: gesture.occ.date, start: gesture.occ.start, end: gesture.occ.end };
    gesture.el.classList.add('is-dragging');
    cols[api.days.indexOf(gesture.occ.date)]?.append(ghost);
    document.body.classList.add('is-gesturing');
    navigator.vibrate?.(8);
    loop();
  }

  function beginResize(kind) {
    gesture.active = true;
    gesture.mode = kind;
    gesture.target = { date: gesture.occ.date, start: gesture.occ.start, end: gesture.occ.end };
    gesture.el.classList.add('is-resizing');
    document.body.classList.add('is-gesturing');
    loop();
  }

  /* ---------------------------------------------------------- Boucle rAF */
  function autoscroll() {
    const sr = scroller.getBoundingClientRect();
    const headH = root.querySelector('.tg-head').offsetHeight;
    const edge = 56;
    const top = sr.top + headH + edge;
    const bottom = sr.bottom - edge;
    let dy = 0;
    if (gesture.y < top) dy = -Math.min(16, (top - gesture.y) / 5 + 2);
    else if (gesture.y > bottom) dy = Math.min(16, (gesture.y - bottom) / 5 + 2);
    if (dy) scroller.scrollTop += dy;
  }

  function update() {
    const { occ, mode } = gesture;
    const g = geometry();
    const { idx, min } = pointToSlot(gesture.x, gesture.y, g);
    let target;
    if (mode === 'drag') {
      const dur = occ.end - occ.start;
      const start = clamp(snap(min - gesture.grab, api.step), api.d0, Math.max(api.d0, api.d1 - dur));
      target = { date: api.days[idx], start, end: start + dur };
      const col = cols[idx];
      if (gesture.ghost.parentElement !== col) col.append(gesture.ghost);
      setTimes(gesture.ghost, target.start, target.end);
      showConflict(gesture.ghost, target, occ);
    } else if (mode === 'resize-end') {
      const end = clamp(snap(min, api.step), occ.start + api.step, Math.max(api.d1, occ.end));
      target = { date: occ.date, start: occ.start, end };
      setTimes(gesture.el, target.start, target.end);
      showConflict(gesture.el, target, occ);
    } else {
      const start = clamp(snap(min, api.step), Math.min(api.d0, occ.start), occ.end - api.step);
      target = { date: occ.date, start, end: occ.end };
      setTimes(gesture.el, target.start, target.end);
      showConflict(gesture.el, target, occ);
    }
    gesture.target = target;
  }

  function loop() {
    cancelAnimationFrame(raf);
    const frame = () => {
      if (!gesture?.active) return;
      autoscroll();
      update();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  /* ----------------------------------------------------------------- Fin */
  function cleanup() {
    cancelAnimationFrame(raf);
    clearTimeout(gesture?.timer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKey, true);
    document.body.classList.remove('is-gesturing');
    gesture = null;
  }

  function revert() {
    const { el, occ, ghost } = gesture;
    ghost?.remove();
    el.classList.remove('is-dragging', 'is-resizing', 'is-conflict');
    el.querySelector('.drag-tag')?.remove();
    setTimes(el, occ.start, occ.end);
  }

  function onKey(e) {
    if (e.key !== 'Escape' || !gesture) return;
    e.stopPropagation();
    if (gesture.active) revert();
    cleanup();
  }

  function onCancel(e) {
    if (!gesture || e.pointerId !== gesture.pointerId) return;
    if (gesture.active) revert();
    cleanup();
  }

  function onMove(e) {
    if (!gesture || e.pointerId !== gesture.pointerId) return;
    gesture.x = e.clientX;
    gesture.y = e.clientY;
    if (gesture.active) return;
    const dist = Math.hypot(e.clientX - gesture.x0, e.clientY - gesture.y0);
    if (gesture.kind === 'block') {
      if (gesture.pointerType === 'mouse') {
        if (dist > MOUSE_SLOP) beginDrag();
      } else if (dist > TAP_SLOP) {
        clearTimeout(gesture.timer);
        gesture.cancelled = true;
      }
    } else if (gesture.kind === 'empty' && dist > TAP_SLOP) {
      gesture.cancelled = true;
    }
  }

  function onUp(e) {
    if (!gesture || e.pointerId !== gesture.pointerId) return;
    const g = gesture;
    if (g.active) {
      const { occ, target } = g;
      revert();
      cleanup();
      if (target.date !== occ.date || target.start !== occ.start || target.end !== occ.end) api.onMove(occ, target);
      return;
    }
    const moved = Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > TAP_SLOP;
    const quick = performance.now() - g.t0 < 600;
    const { kind, occ, el, pointerType } = g;
    cleanup();
    if (moved || g.cancelled) return;
    if (kind === 'block') {
      if (!quick && pointerType !== 'mouse') return;
      const now = performance.now();
      if (lastTap.key === occ.key && now - lastTap.t < DOUBLE_TAP) {
        lastTap = { key: null, t: 0 };
        api.onEdit(occ);
      } else {
        lastTap = { key: occ.key, t: now };
        api.onMenu(occ, el, { pointerType, x: e.clientX, y: e.clientY });
      }
    } else if (kind === 'empty') {
      if (popoverRecentlyClosed() || !quick) return;
      const { idx, min } = pointToSlot(e.clientX, e.clientY, geometry());
      const start = clamp(Math.floor(min / api.step) * api.step, api.d0, api.d1 - api.step);
      api.onCreate({ date: api.days[idx], start });
    }
  }

  function onDown(e) {
    lastPointerType = e.pointerType;
    if (gesture || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const blk = e.target.closest('.blk');
    const base = { pointerId: e.pointerId, pointerType: e.pointerType, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), active: false };
    if (blk && !blk.classList.contains('is-ghost')) {
      const occ = api.occs.get(blk.dataset.key);
      if (!occ) return;
      const grip = e.target.closest('.grip');
      gesture = { ...base, kind: 'block', el: blk, occ };
      if (grip) {
        e.preventDefault();
        beginResize(grip.classList.contains('grip-top') ? 'resize-start' : 'resize-end');
      } else if (e.pointerType !== 'mouse') {
        gesture.timer = setTimeout(beginDrag, LONG_PRESS);
      }
    } else if (e.target.closest('.tg-col')) {
      gesture = { ...base, kind: 'empty' };
    } else {
      return;
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
  }

  root.addEventListener('pointerdown', onDown);
  // Une fois la séance saisie au doigt, le défilement de la page ne doit plus prendre le dessus.
  root.addEventListener('touchmove', (e) => gesture?.active && e.cancelable && e.preventDefault(), { passive: false });

  /* ------------------------------------------------------ Menu contextuel */
  root.addEventListener('contextmenu', (e) => {
    const blk = e.target.closest('.blk');
    if (!blk) return;
    e.preventDefault();
    if (lastPointerType !== 'mouse') return;
    const occ = api.occs.get(blk.dataset.key);
    if (occ) api.onMenu(occ, blk, { pointerType: 'mouse', x: e.clientX, y: e.clientY, context: true });
  });

  /* --------------------------------------------------------------- Clavier */
  root.addEventListener('keydown', (e) => {
    const blk = e.target.closest?.('.blk');
    if (!blk || e.target !== blk) return;
    const occ = api.occs.get(blk.dataset.key);
    if (!occ) return;
    const dur = occ.end - occ.start;
    const arrows = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      api.onMenu(occ, blk, { pointerType: 'keyboard' });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      api.onDelete(occ, blk);
    } else if (arrows[e.key]) {
      e.preventDefault();
      const [dx, dy] = arrows[e.key];
      if (e.shiftKey && dy) {
        const end = clamp(occ.end + dy * api.step, occ.start + api.step, api.d1);
        if (end !== occ.end) api.onMove(occ, { date: occ.date, start: occ.start, end }, { silent: true });
      } else {
        const i = api.days.indexOf(occ.date) + dx;
        const date = api.days[clamp(i, 0, api.days.length - 1)];
        const start = clamp(occ.start + dy * api.step, api.d0, Math.max(api.d0, api.d1 - dur));
        if (date !== occ.date || start !== occ.start) api.onMove(occ, { date, start, end: start + dur }, { silent: true });
      }
    }
  });
}
