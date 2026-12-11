import scenes from '../world/scenes.it.json' with { type: 'json' };
import { leaksSeal } from '../core/text.js';
import { filterVoice } from './filter.js';

export function offlineFor(state) {
  const scene = scenes.scenes[state.sceneIndex] || scenes.scenes[0];
  const echoed = [...state.saidInScene].reverse().find((line) => String(line || '').trim() && !leaksSeal(line, state.seal?.text))
    || state.profile?.q1
    || 'il silenzio';
  const name = state.name || 'tu';
  const filled = scene.offline.replaceAll('{line}', echoed).replaceAll('{name}', name);
  const shadow = {
    ...state,
    saidInScene: state.saidInScene.concat(echoed),
  };
  const filtered = filterVoice(filled, shadow, { limitWords: false });
  if (!filtered.empty) return filtered.text;
  return scene.fallback.replaceAll('{name}', name);
}
