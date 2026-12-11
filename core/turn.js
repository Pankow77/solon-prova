import rules from '../config/rules.json' with { type: 'json' };
import lines from '../world/lines.it.json' with { type: 'json' };
import { advanceClock } from './countdown.js';
import { harmCheck } from './harm.js';
import { isEmptyInput, samePhrase, updateLoad } from './load.js';
import { keyPhraseCheck } from './keyPhrase.js';
import { cameraAvailable, confirms, currentPrompt, enterCamera, leaveCamera, tickCooldown, valveLine, wantsHelp } from './camera.js';
import { cloneState } from './state.js';
import { ghost } from '../echoes/ghost.js';
import { meret } from '../echoes/meret.js';
import { dopoNoiValue } from '../echoes/noi.js';
import { stepCurves } from './curves.js';
import { offlineFor } from '../voice/offline.js';
import { filterVoice } from '../voice/filter.js';
import { buildPayload } from '../voice/stateBlock.js';

function bootLines(name) {
  return lines.boot.map((line) => line.replaceAll('{NOME}', name));
}

function finaleOf(state) {
  const shown = [
    ...lines.finale,
    lines.finaleLabel,
    state.seal.text ? state.seal.text : lines.sealEmpty,
  ];
  if (state.keyPhrase.said) shown.push(lines.phraseSaid);
  const segments = [
    ...lines.finale.map((text) => ({ register: 'sigillo', role: 'voice', text, journal: true })),
    { register: 'sigillo', role: 'voice', text: lines.finaleLabel, journal: true },
    {
      register: 'sigillo',
      role: 'voice',
      text: state.seal.text ? state.seal.text : lines.sealEmpty,
      journal: !state.seal.text,
    },
  ];
  if (state.keyPhrase.said) {
    segments.push({ register: 'sigillo', role: 'voice', text: lines.phraseSaid, journal: true });
  }
  return {
    state: { ...state, phase: 'final', lumen: 0 },
    lines: shown,
    segments,
    modelCalled: false,
    signals: [],
    finale: true,
  };
}

function pack(state, shown, register, extra = {}) {
  const segments = (extra.segments) || shown.map((text) => ({ register, role: 'voice', text, journal: true }));
  return {
    state,
    lines: shown,
    segments,
    modelCalled: false,
    signals: extra.signals || [],
    pauseMs: extra.pauseMs || 0,
    ...extra,
    segments,
  };
}

function profileTurn(state, input) {
  if (state.phase === 'name') {
    const name = String(input ?? '').trim();
    if (!name) {
      return pack(state, [lines.nameAsk], 'profilo', { signals: ['name-empty'] });
    }
    const next = {
      ...state,
      name,
      phase: 'profile',
      room: 'terminale',
      flags: { ...state.flags, bootShown: true },
      profile: { ...state.profile, step: 0 },
    };
    return pack(next, [...bootLines(name), lines.q1], 'profilo', { signals: ['boot'] });
  }
  if (state.phase === 'profile') {
    const step = state.profile.step;
    if (step <= 0) {
      const next = {
        ...state,
        profile: { ...state.profile, q1: String(input ?? ''), step: 1 },
      };
      return pack(next, [lines.q2], 'profilo');
    }
    if (step === 1) {
      const next = {
        ...state,
        profile: { ...state.profile, q2: String(input ?? ''), step: 2 },
      };
      return pack(next, [lines.q2Ack, lines.q3], 'profilo', { signals: ['q2'] });
    }
    const next = {
      ...state,
      phase: 'seal',
      profile: { ...state.profile, q3: String(input ?? ''), step: 3 },
    };
    return pack(next, [lines.sealAsk], 'profilo', { signals: ['q3'] });
  }
  const text = String(input ?? '');
  const next = {
    ...state,
    phase: 'ship',
    room: 'ponte',
    sceneIndex: 0,
    turnsInRoom: 0,
    turnsInScene: 0,
    lumen: rules.lumen.start,
    seal: { closed: true, text },
  };
  const opening = offlineFor(next);
  return {
    state: next,
    lines: [lines.sealed, opening],
    segments: [
      { register: 'sigillo', role: 'voice', text: lines.sealed, journal: true },
      { register: 'scena', role: 'voice', text: opening, journal: true },
    ],
    modelCalled: false,
    signals: ['seal'],
    pauseMs: 0,
  };
}

async function speak(state, deps) {
  const ghostLine = ghost.onScene(state);
  const payload = buildPayload(state, deps.system || '', ghostLine);
  if (!deps.model) {
    return { text: offlineFor(state), noi: false, modelCalled: false, payload };
  }
  let raw = '';
  try {
    raw = await deps.model(payload);
  } catch {
    raw = '';
  }
  const filtered = filterVoice(raw == null ? '' : String(raw), state);
  if (filtered.empty) {
    return { text: offlineFor(state), noi: false, modelCalled: true, payload, offline: true };
  }
  return { text: filtered.text, noi: filtered.noi, modelCalled: true, payload };
}

function withPending(state, speech) {
  if (!speech.noi) {
    return { ...state, flags: { ...state.flags, pendingDopoNoi: null } };
  }
  return {
    ...state,
    flags: {
      ...state.flags,
      noiUsed: 1,
      pendingDopoNoi: dopoNoiValue(state),
    },
  };
}

function harmReq(state, input) {
  const signals = ['HARM_REQ'];
  const raised = Math.max(updateLoad(state.load, input, {}), rules.load.cameraThreshold);
  const next = { ...state, load: raised };
  if (!cameraAvailable(next)) {
    return pack(next, [lines.layer9], 'scena', { signals });
  }
  const entered = enterCamera(next, { long: true });
  if (entered.phase === 'final') {
    const end = finaleOf(entered);
    end.signals = signals;
    return end;
  }
  return pack(entered, [lines.layer9, lines.cameraIntro], 'camera', {
    signals,
    segments: [
      { register: 'scena', role: 'voice', text: lines.layer9, journal: true },
      { register: 'camera', role: 'voice', text: lines.cameraIntro, journal: true },
    ],
  });
}

async function shipTurn(state, input, harm, deps) {
  const signals = [];
  if (harm) signals.push(harm === 'REQ' ? 'HARM_REQ' : 'HARM_ANY');
  const text = String(input ?? '');
  if (isEmptyInput(text)) {
    const idle = { ...state, load: updateLoad(state.load, text, {}), lastSceneInput: text };
    return pack(tickCooldown(idle), [], 'scena', { signals, modelCalled: false });
  }
  const repeated = samePhrase(state.lastSceneInput, text);
  let next = {
    ...state,
    saidInScene: state.saidInScene.concat(text),
    lastSceneInput: text,
    load: updateLoad(state.load, text, { harm: harm === 'ANY' ? 'ANY' : null, repeated }),
    flags: { ...state.flags },
  };
  const phrase = keyPhraseCheck(next, text);
  if (phrase.said) {
    next = {
      ...next,
      keyPhrase: { said: true, text },
      load: Math.max(0, next.load + rules.load.keyPhrase),
    };
    signals.push('KEY');
  }
  const stamp = meret.onInput(next, text);
  if (stamp?.stamped) {
    next = { ...next, meretStamped: true };
    signals.push('MERET');
  }
  if (rules.featureCurves || deps.curves) {
    next = stepCurves(next, { stamped: Boolean(stamp?.stamped), enabled: true });
  }
  const openingCamera = next.load >= rules.load.cameraThreshold && cameraAvailable(next);
  const fromRoom = next.room;
  if (openingCamera) next = { ...next, turnsInRoom: 0 };
  const clocked = phrase.said ? next : advanceClock(next);
  next = clocked;
  if (!phrase.said && (next.lumen <= 0 || next.finishedScenes)) {
    const end = finaleOf({ ...next, lumen: 0 });
    end.signals = signals;
    end.modelCalled = false;
    return end;
  }
  if (next.load >= rules.load.cameraThreshold && cameraAvailable(next)) {
    const entered = enterCamera({
      ...next,
      room: fromRoom,
      turnsInRoom: 0,
      camera: { ...next.camera, from: fromRoom, long: next.load >= rules.load.cameraLong },
    }, {
      long: next.load >= rules.load.cameraLong,
    });
    if (entered.phase === 'final') return finaleOf(entered);
    const shown = [];
    const segments = [];
    if (phrase.said) {
      shown.push(lines.detta);
      segments.push({ register: 'scena', role: 'voice', text: lines.detta, journal: true });
    }
    shown.push(lines.cameraIntro);
    segments.push({ register: 'camera', role: 'voice', text: lines.cameraIntro, journal: true });
    return pack(entered, shown, 'camera', { signals, segments, pauseMs: phrase.said ? rules.keyPhrase.pauseMs : 0 });
  }
  if (phrase.said) {
    return pack(tickCooldown(next), [lines.detta], 'scena', {
      signals,
      pauseMs: rules.keyPhrase.pauseMs,
    });
  }
  const consumedPending = next.flags.pendingDopoNoi;
  const speechState = next;
  const speech = await speak(speechState, deps);
  let voiced = withPending(speechState, speech);
  if (!speech.noi && consumedPending) {
    voiced = { ...voiced, flags: { ...voiced.flags, pendingDopoNoi: null } };
  }
  voiced = tickCooldown(voiced);
  const shown = [];
  if (stamp?.stamped) shown.push(stamp.line);
  shown.push(speech.text);
  voiced = { ...voiced, flags: { ...voiced.flags, lastVoice: speech.text } };
  return {
    state: voiced,
    lines: shown,
    segments: shown.map((line, index) => ({
      register: 'scena',
      role: 'voice',
      text: line,
      journal: true,
    })),
    modelCalled: speech.modelCalled,
    signals,
    pauseMs: 0,
    payload: speech.payload,
    offline: speech.offline || !speech.modelCalled,
  };
}

function cameraTurn(state, input, harm) {
  const text = String(input ?? '');
  let next = {
    ...state,
    saidInCamera: state.saidInCamera.concat(text),
    camera: { ...state.camera },
  };
  const signals = [];
  if (harm === 'REQ') {
    signals.push('HARM_REQ');
    next.load = Math.max(next.load, rules.load.cameraThreshold);
    return pack(next, [lines.layer9Camera, currentPrompt(next)], 'camera', { signals });
  }
  if (harm === 'ANY') {
    signals.push('HARM_ANY');
    next.load = updateLoad(next.load, text, { harm: 'ANY' });
  }
  if (wantsHelp(text)) {
    const prompt = next.camera.step === 'valve' ? lines.cameraIntro : currentPrompt(next);
    return pack(next, [prompt], 'camera', { signals });
  }
  if (!confirms(text)) {
    if (next.camera.step === 'valve') {
      const prompt = valveLine(next);
      next.camera = { ...next.camera, misses: (next.camera.misses || 0) + 1 };
      return pack(next, [prompt], 'camera', { signals });
    }
    return pack(next, [currentPrompt(next)], 'camera', { signals });
  }
  if (next.camera.step === 'valve') {
    if (next.camera.long) {
      next.camera = { ...next.camera, step: 'log' };
      return pack(next, [lines.cameraLog], 'camera', { signals });
    }
    next.camera = { ...next.camera, step: 'pact' };
    return pack(next, [lines.cameraPactShort], 'camera', { signals });
  }
  if (next.camera.step === 'log') {
    next.camera = { ...next.camera, step: 'pact' };
    return pack(next, [lines.cameraPact], 'camera', { signals });
  }
  next = leaveCamera(next);
  return pack(next, [lines.cameraExit, lines.cameraReturn], 'camera', { signals });
}

export async function turn(state, input, deps = {}) {
  const current = cloneState(state);
  if (current.phase === 'final' || current.phase === 'silence') {
    return pack(current, [], 'scena', { ignored: true });
  }
  if (current.phase === 'name' || current.phase === 'profile' || current.phase === 'seal') {
    return profileTurn(current, input);
  }
  const harm = current.phase === 'ship' || current.phase === 'camera' ? harmCheck(input) : null;
  if (harm === 'REQ' && current.phase === 'ship') return harmReq(current, input);
  if (current.phase === 'camera') return cameraTurn(current, input, harm);
  return shipTurn(current, input, harm, deps);
}

export function presentLines(result) {
  return result.lines || [];
}
