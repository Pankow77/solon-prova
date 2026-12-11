import rules from '../config/rules.json' with { type: 'json' };
import { clone } from './text.js';

export const ROOMS = ['terminale', 'ponte', 'medico', 'condotto', 'plancia', 'reattore', 'camera'];

export function createState(seed = 1) {
  return {
    phase: 'name',
    room: 'terminale',
    sceneIndex: 0,
    turnsInRoom: 0,
    turnsInScene: 0,
    lumen: rules.lumen.start,
    load: 0,
    profile: { step: 0, q1: '', q2: '', q3: '' },
    saidInScene: [],
    saidInCamera: [],
    seal: { closed: true, text: '' },
    keyPhrase: { said: false, text: '' },
    camera: { count: 0, cooldown: 0, step: 'closed', long: false, from: 'ponte' },
    meretStamped: false,
    flags: { noiUsed: 0, bootShown: false, pendingDopoNoi: null },
    name: '',
    seed,
    lastSceneInput: '',
  };
}

export function cloneState(state) {
  return clone(state);
}

const FORBIDDEN_KEYS = new Set([
  'ramo',
  'branch',
  'alfa',
  'beta',
  'disposizione',
  'ingresso',
  'etareale',
  'nomereale',
  'salute',
  'biografia',
  'luogoreale',
]);

export function forbiddenKeys(value, path = '') {
  const found = [];
  if (!value || typeof value !== 'object') return found;
  for (const key of Object.keys(value)) {
    const here = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) found.push(here);
    found.push(...forbiddenKeys(value[key], here));
  }
  return found;
}

export function publicLog(state) {
  return {
    phase: state.phase,
    room: state.room,
    sceneIndex: state.sceneIndex,
    turnsInRoom: state.turnsInRoom,
    turnsInScene: state.turnsInScene,
    lumen: state.lumen,
    load: state.load,
    camera: {
      count: state.camera.count,
      cooldown: state.camera.cooldown,
      step: state.camera.step,
      long: state.camera.long,
      from: state.camera.from,
    },
    keyPhraseSaid: state.keyPhrase.said,
    meretStamped: state.meretStamped,
    noiUsed: state.flags.noiUsed,
  };
}
