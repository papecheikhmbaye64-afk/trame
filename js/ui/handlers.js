/** Gestionnaires d'événements de la grille, partagés par les vues semaine et jour. */
import * as actions from './actions.js';
import { deleteFlow } from './flows.js';
import { openSessionMenu } from './sessionMenu.js';
import { openSessionDialog } from './sessionDialog.js';

export function gridHandlers() {
  return {
    onOpenDay: (iso) => {
      actions.go(iso);
      actions.setView('day');
    },
    onMenu: (occ, el, info) => openSessionMenu(occ, el, info),
    onEdit: (occ) => openSessionDialog({ mode: 'edit', occ }),
    onCreate: (slot) => openSessionDialog({ mode: 'create', prefill: slot }),
    onMove: (occ, slot, opts) => actions.moveOccurrenceTo(occ, slot, opts),
    onDelete: (occ, el) => deleteFlow(occ, el),
  };
}
