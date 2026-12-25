/** Glissement horizontal au doigt pour passer à la période précédente ou suivante. Ne gêne ni le défilement ni le glisser-déposer des séances. */
export function attachSwipe(el, onStep) {
  let s = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.target.closest?.('.grip')) return;
    s = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dead: false };
  });
  el.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    if (document.querySelector('.is-dragging, .is-resizing')) s.dead = true;
    const dx = Math.abs(e.clientX - s.x);
    const dy = Math.abs(e.clientY - s.y);
    if (dy > 14 && dy > dx) s.dead = true;
  });
  el.addEventListener('pointerup', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const { x, y, t, dead } = s;
    s = null;
    if (dead) return;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.8 && performance.now() - t < 1000) onStep(dx < 0 ? 1 : -1);
  });
  el.addEventListener('pointercancel', () => (s = null));
}
