/**
 * Clavier mobile : suit la zone réellement visible. Sur iPhone le clavier recouvre la page et la décale ;
 * les fenêtres se calent donc sur cette zone, et seul leur contenu défile pour montrer le champ actif.
 */
const mobile = window.matchMedia('(max-width: 699px), (max-height: 500px) and (pointer: coarse)');

function reveal(field) {
  const box = field.closest('.modal-body');
  if (!box) return;
  const f = field.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  // Jamais de scrollIntoView : il ferait aussi glisser la page entière sous le clavier.
  if (f.top < b.top + 8 || f.bottom > b.bottom - 8) box.scrollTop += f.top - b.top - (b.height - f.height) / 2;
}

export function trackViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement;
  const typing = () => document.activeElement?.matches?.('input:not([type="file"]), textarea');
  if (vv) {
    const sync = () => {
      root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
      root.style.setProperty('--vvt', `${Math.max(0, Math.round(vv.offsetTop))}px`);
      root.style.setProperty('--vvb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
      root.classList.toggle('is-keyboard', Boolean(typing()) && window.innerHeight - vv.height > 140);
    };
    vv.addEventListener('resize', () => {
      sync();
      if (mobile.matches && typing()) reveal(document.activeElement);
    });
    vv.addEventListener('scroll', sync);
    document.addEventListener('focusout', () => setTimeout(sync, 50));
    sync();
  }
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!mobile.matches || !t.matches?.('input, textarea, select')) return;
    setTimeout(() => reveal(t), 320);
  });
}
