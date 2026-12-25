import { seedData } from './domain/model.js';
import { monthStart, todayIso } from './lib/dates.js';
import { createStore } from './state/store.js';
import { createSaver, loadData } from './state/persist.js';
import { ctx } from './ui/context.js';
import { createApp } from './ui/app.js';

const today = todayIso();
const stored = loadData(today);
const data = stored || seedData(today);
// Premier lancement sur téléphone : on ouvre la journée, plus lisible qu'une semaine entière.
if (!stored && window.matchMedia('(max-width: 699px)').matches) data.settings = { ...data.settings, view: 'day' };

const store = createStore(data, {
  cursor: today,
  miniMonth: monthStart(today),
  hidden: new Set(),
  railOpen: false,
});
ctx.store = store;
ctx.today = today;

const save = createSaver();
save(data);
store.subscribe((state, kind) => kind !== 'ui' && save(state.data));

createApp(document.getElementById('app'));
