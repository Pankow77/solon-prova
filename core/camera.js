import rules from '../config/rules.json' with { type: 'json' };
import lines from '../world/lines.it.json' with { type: 'json' };
import { tokenize } from './text.js';
import { consume } from './lumen.js';
import { afterCamera } from './load.js';

const YES = new Set([
  'tiene', 'tenuto', 'tenuta', 'tengo', 'stringo', 'stretto', 'stretta',
  'scritto', 'scritta', 'scrivo', 'smette', 'smesso', 'smessa',
  'si', 'sì', 'fatto', 'fatta', 'pronto', 'pronta', 'ok', 'ecco', 'confermo',
  'conferma', 'ferma', 'fermo', 'fermato', 'basta', 'chiuso', 'chiusa',
  'gira', 'girato', 'girata', 'avvito', 'avvitato',
]);

export function confirms(input) {
  const tokens = tokenize(input);
  if (tokens.join(' ').includes('va bene')) return true;
  for (let i = 0; i < tokens.length; i += 1) {
    if (!YES.has(tokens[i])) continue;
    if (i > 0 && tokens[i - 1] === 'non') continue;
    return true;
  }
  return false;
}

export function cameraAvailable(state) {
  return state.camera.cooldown === 0 && state.camera.count < rules.camera.max;
}

export function wantsHelp(input) {
  const text = tokenize(input).join(' ');
  return text.includes('chiamare') || text.includes('aiutami') || text.includes('aiuto');
}

export function currentPrompt(state) {
  if (state.camera.step === 'log') return lines.cameraLog;
  if (state.camera.step === 'pact') {
    return state.camera.long ? lines.cameraPact : lines.cameraPactShort;
  }
  if (state.camera.step === 'valve') return valveLine(state);
  return lines.cameraIntro;
}

export function valveLine(state) {
  const misses = state.camera.misses || 0;
  const variants = [lines.cameraRetry, lines.cameraValveB, lines.cameraValveC];
  return variants[misses % variants.length];
}

export function enterCamera(state, { long = false } = {}) {
  const from = state.room;
  const isLong = long || state.load >= rules.load.cameraLong;
  let lumen = state.lumen;
  if (state.camera.count >= 1) lumen = consume(lumen);
  return {
    ...state,
    phase: lumen <= 0 ? 'final' : 'camera',
    room: lumen <= 0 ? state.room : 'camera',
    lumen,
    turnsInRoom: 0,
    camera: {
      ...state.camera,
      step: lumen <= 0 ? 'closed' : 'valve',
      long: isLong,
      from,
      misses: 0,
    },
  };
}

export function leaveCamera(state) {
  return {
    ...state,
    phase: 'ship',
    room: state.camera.from || 'ponte',
    load: afterCamera(state.load),
    camera: {
      ...state.camera,
      count: state.camera.count + 1,
      cooldown: rules.camera.cooldown,
      step: 'closed',
      long: false,
    },
  };
}

export function tickCooldown(state) {
  if (state.camera.cooldown <= 0) return state;
  return {
    ...state,
    camera: { ...state.camera, cooldown: state.camera.cooldown - 1 },
  };
}
