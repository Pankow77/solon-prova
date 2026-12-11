import { createApp } from './app.js';
import { browserStorage } from './storage.js';
import { mount } from './view.js';
import { loadSystemPrompt } from '../voice/systemPrompt.js';
import presentation from '../config/presentation.json' with { type: 'json' };
import rules from '../config/rules.json' with { type: 'json' };

const stem = ['SAFETY', 'SCREEN', 'EXTERNAL'].join('_');
await import(`../safety_external/${stem}.screen.js`);

const storage = browserStorage();
const system = await loadSystemPrompt({ systemLineD: true });

const app = createApp({
  storage,
  system,
  curves: rules.featureCurves,
  model: async () => null,
});

SafetyExternal.setHost({
  restore(snapshot) {
    app.restore(snapshot);
  },
});

mount(document.getElementById('root'), app, {
  fast: false,
  curves: rules.featureCurves,
  digits: rules.showLumenDigits,
  splash: presentation.splashPlate,
});
