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
  let text = filterVoice(filled, shadow, { limitWords: false }).text;
  if (!text) text = scene.fallback.replaceAll('{name}', name);
  if (alreadySigned(state)) text = text.replaceAll('Firma qui. ', '').replaceAll('Firma qui', '');
  if (text && text === state.flags?.lastVoice) {
    const alt = scene.fallback.replaceAll('{name}', name).replaceAll('Firma qui. ', '').replaceAll('Firma qui', '');
    if (alt && alt !== text) text = alt;
  }
  return text.trim();
}

function alreadySigned(state) {
  const bag = [...(state.saidInScene || []), state.profile?.q1, state.profile?.q2];
  return bag.some((line) => /\bfirm/iu.test(String(line || '')));
}
