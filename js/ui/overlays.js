/** Couches flottantes : popover, toasts, fenêtres modales et panneaux latéraux. */
import { h, icon, on } from '../lib/dom.js';
import { clamp, reducedMotion } from '../lib/util.js';

const layer = () => document.getElementById('layer');

/* ---------------------------------------------------------------- Popover */
let current = null;
let closedAt = 0;

export const popoverOpen = () => Boolean(current);
/** Vrai juste après la fermeture d'un popover : le geste qui l'a fermé ne doit rien déclencher d'autre. */
export const popoverRecentlyClosed = (ms = 350) => performance.now() - closedAt < ms;

export function closePopover() {
  if (!current) return;
  const { el, offs, onClose, scrim } = current;
  current = null;
  closedAt = performance.now();
  offs.forEach((off) => off());
  el.classList.remove('is-open');
  scrim?.classList.remove('is-open');
  setTimeout(() => {
    el.remove();
    scrim?.remove();
  }, reducedMotion() ? 0 : 160);
  onClose?.();
}

function place(el, anchor) {
  const pad = 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { width: w, height: ht } = el.getBoundingClientRect();
  let x;
  let y;
  if (anchor instanceof Element) {
    const r = anchor.getBoundingClientRect();
    const roomRight = vw - r.right - pad;
    const roomLeft = r.left - pad;
    if (roomRight >= w + 6) x = r.right + 6;
    else if (roomLeft >= w + 6) x = r.left - w - 6;
    else x = clamp(r.left + r.width / 2 - w / 2, pad, vw - w - pad);
    y = r.top;
    if (x === clamp(r.left + r.width / 2 - w / 2, pad, vw - w - pad)) y = r.bottom + 6 + ht > vh - pad ? r.top - ht - 6 : r.bottom + 6;
  } else {
    x = anchor.x + 4;
    y = anchor.y + 4;
  }
  el.style.left = `${clamp(x, pad, Math.max(pad, vw - w - pad))}px`;
  el.style.top = `${clamp(y, pad, Math.max(pad, vh - ht - pad))}px`;
}

export function openPopover({ anchor, content, className = '', onClose, label = '' }) {
  closePopover();
  const el = h('div.pop', { class: className, role: 'dialog', 'aria-label': label, tabindex: -1 }, content);
  const scrim = window.matchMedia('(max-width: 699px)').matches ? h('div.pop-scrim') : null;
  if (scrim) layer().append(scrim);
  layer().append(el);
  place(el, anchor);
  const offs = [
    on(
      document,
      'pointerdown',
      (e) => {
        if (!el.contains(e.target)) closePopover();
      },
      true,
    ),
    on(window, 'keydown', (e) => e.key === 'Escape' && closePopover()),
    on(window, 'resize', closePopover),
    on(document, 'scroll', (e) => !el.contains(e.target) && closePopover(), true),
  ];
  current = { el, offs, onClose, scrim };
  requestAnimationFrame(() => {
    el.classList.add('is-open');
    scrim?.classList.add('is-open');
  });
  return { el, close: closePopover, reposition: () => place(el, anchor) };
}

/* ------------------------------------------------------------------ Toast */
let toastTimer = null;

export function toast(text, actions = [], ms = 5600) {
  const host = layer();
  host.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = h(
    'div.toast',
    { role: 'status' },
    h('span.toast-text', text),
    actions.map((a) =>
      h(
        'button.toast-btn',
        {
          type: 'button',
          onclick: () => {
            dismiss();
            a.run();
          },
        },
        a.label,
      ),
    ),
  );
  const dismiss = () => {
    clearTimeout(toastTimer);
    el.classList.remove('is-open');
    setTimeout(() => el.remove(), reducedMotion() ? 0 : 200);
  };
  host.append(el);
  requestAnimationFrame(() => el.classList.add('is-open'));
  toastTimer = setTimeout(dismiss, actions.length ? ms + 2000 : ms);
  return dismiss;
}

/* ------------------------------------------------------------------ Modal */
/**
 * Fenêtre modale basée sur <dialog> (focus piégé, Échap, couche supérieure natifs).
 * kind : 'dialog' (carte centrée) ou 'sheet' (panneau latéral).
 */
export function createModal({ title, kind = 'dialog', className = '', onClose }) {
  closePopover();
  const dlg = h('dialog.modal', { class: `${kind} ${className}`, 'aria-label': title, tabindex: -1 });
  const titleEl = h('h2.modal-title', title);
  const head = h('header.modal-head', titleEl, h('button.icon-btn', { type: 'button', 'aria-label': 'Fermer', onclick: () => close() }, icon.close()));
  const body = h('div.modal-body');
  const foot = h('footer.modal-foot');
  dlg.append(h('div.modal-panel', head, body, foot));

  let closing = false;
  function close() {
    if (closing) return;
    closing = true;
    dlg.classList.remove('is-open');
    setTimeout(
      () => {
        if (dlg.open) dlg.close();
        dlg.remove();
        onClose?.();
      },
      reducedMotion() ? 0 : 200,
    );
  }

  let downOnBackdrop = false;
  dlg.addEventListener('pointerdown', (e) => (downOnBackdrop = e.target === dlg));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && downOnBackdrop) close();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  layer().append(dlg);
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('is-open'));
  dlg.focus({ preventScroll: true });

  return { dlg, head, body, foot, close, setTitle: (t) => (titleEl.textContent = t) };
}

/** Confirmation simple, résolue par une promesse. */
export function confirmDialog({ title, text, confirm = 'Confirmer', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const done = (v) => {
      if (answered) return;
      answered = true;
      resolve(v);
      m.close();
    };
    const m = createModal({ title, kind: 'dialog', className: 'dialog-sm', onClose: () => done(false) });
    m.body.append(h('p.modal-text', text));
    m.foot.append(
      h('button.btn.btn-ghost', { type: 'button', onclick: () => done(false) }, 'Annuler'),
      h('button.btn', { type: 'button', class: danger ? 'btn-danger' : 'btn-primary', onclick: () => done(true) }, confirm),
    );
  });
}
