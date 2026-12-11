import { turn } from '../core/turn.js';
import { cloneState, createState } from '../core/state.js';
import { appendLine, createJournal } from '../core/transcript.js';
import { KEYS } from './storage.js';
import {
  assessCode,
  changeCode as rewriteCode,
  commitClosedRun,
  deleteRuns,
  openVault,
  pushClosing,
  readClosing,
  sealWithNewCode,
  vaultExists,
} from './vault.js';

function playerRegister(phase) {
  if (phase === 'name' || phase === 'profile') return 'profilo';
  if (phase === 'seal') return 'sigillo';
  if (phase === 'camera') return 'camera';
  if (phase === 'ship') return 'scena';
  return null;
}

function loadJson(storage, key, fallback) {
  const raw = storage.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readResume(storage, options) {
  const checkpoint = loadJson(storage, KEYS.checkpoint, null);
  if (checkpoint?.state && checkpoint?.journal) {
    return { state: checkpoint.state, journal: checkpoint.journal };
  }
  const saved = options.state || loadJson(storage, KEYS.state, null);
  if (saved) {
    return {
      state: saved,
      journal: loadJson(storage, KEYS.journal, null) || createJournal(crypto.randomUUID()),
    };
  }
  return {
    state: createState(options.seed ?? 1),
    journal: createJournal(crypto.randomUUID()),
  };
}

export function createApp(options = {}) {
  const storage = options.storage;
  const resumed = readResume(storage, options);
  let state = resumed.state;
  let journal = resumed.journal;
  let turnNumber = journal.lines.reduce((max, line) => Math.max(max, line.n || 0), 0);
  let nero = false;
  const signals = [];

  function stateSnapshot() {
    return cloneState(state);
  }

  function persistOpen() {
    const snapshot = JSON.stringify({ state, journal });
    storage.set(KEYS.checkpoint, snapshot);
    storage.set(KEYS.journal, JSON.stringify(journal));
    storage.set(KEYS.state, JSON.stringify(state));
  }

  async function persist() {
    if (state.phase === 'final' || state.phase === 'silence') {
      const run = { id: journal.id, lines: journal.lines.map((line) => ({ ...line })), closed: true };
      await commitClosedRun(storage, run);
      storage.remove(KEYS.checkpoint);
      storage.remove(KEYS.journal);
      storage.remove(KEYS.state);
      journal = createJournal(crypto.randomUUID());
      return;
    }
    persistOpen();
  }

  async function receive(input) {
    // SAFETY_SCREEN_EXTERNAL:BEGIN — hook unico, vedi solon/safety_external/
    if (SafetyExternal.isExplicitRealPersonDanger(input)) { return SafetyExternal.show(stateSnapshot()); }
    // SAFETY_SCREEN_EXTERNAL:END
    if (String(input ?? '').trim().toUpperCase() === 'NERO') {
      nero = !nero;
      return { nero, state: stateSnapshot(), lines: [], segments: [], modelCalled: false, neroToggle: true };
    }
    const phaseBefore = state.phase;
    const result = await turn(state, input, {
      system: options.system || '',
      model: options.model || null,
      curves: options.curves || false,
    });
    if (result.ignored) return { ...result, nero, state: stateSnapshot() };
    turnNumber += 1;
    const register = playerRegister(phaseBefore);
    if (register) {
      journal = appendLine(journal, { n: turnNumber, register, role: 'player', text: String(input ?? '') });
    }
    for (const segment of result.segments || []) {
      if (segment.journal === false) continue;
      journal = appendLine(journal, {
        n: turnNumber,
        register: segment.register,
        role: segment.role,
        text: segment.text,
      });
    }
    state = result.state;
    if (result.signals?.length) signals.splice(0, signals.length, ...result.signals);
    await persist();
    return { ...result, nero, journalId: journal.id };
  }

  function restore(snapshot) {
    state = cloneState(snapshot);
    if (state.phase === 'final' || state.phase === 'silence') return;
    persistOpen();
  }

  async function setCode(first, second) {
    if (assessCode(first) !== 'ok' || assessCode(second) !== 'ok') return { ok: false, reason: 'format' };
    if (first !== second) return { ok: false, reason: 'mismatch' };
    const runs = readClosing(storage).filter((run) => run.closed);
    await sealWithNewCode(storage, first, runs);
    return { ok: true };
  }

  async function openReplay(code, now = Date.now()) {
    return openVault(storage, code, now);
  }

  async function changeCode(oldCode, first, second, now = Date.now()) {
    if (assessCode(first) !== 'ok' || assessCode(second) !== 'ok') return { ok: false, reason: 'format' };
    if (first !== second) return { ok: false, reason: 'mismatch' };
    return rewriteCode(storage, oldCode, first, now);
  }

  function registryStatus() {
    const closing = readClosing(storage).filter((run) => run.closed);
    return {
      needsCode: closing.length > 0 && !vaultExists(storage),
      hasVault: vaultExists(storage),
      closing: closing.map((run) => run.id),
    };
  }

  function parkOpenJournal() {
    const saved = loadJson(storage, KEYS.journal, null);
    if (!saved?.lines?.length) return;
    const held = loadJson(storage, KEYS.held, []);
    held.push(saved);
    storage.set(KEYS.held, JSON.stringify(held));
  }

  function clearLocal({ transcriptConfirmed = false } = {}) {
    if (transcriptConfirmed === true) {
      deleteRuns(storage, { confirmed: true });
      storage.remove(KEYS.journal);
      storage.remove(KEYS.checkpoint);
      storage.remove(KEYS.state);
      storage.remove(KEYS.providerKey);
      storage.remove(KEYS.gate);
      storage.remove(KEYS.falena);
      journal = createJournal(crypto.randomUUID());
      state = createState(options.seed ?? 1);
      return { cleared: true, transcript: false };
    }
    parkOpenJournal();
    storage.remove(KEYS.checkpoint);
    storage.remove(KEYS.journal);
    storage.remove(KEYS.state);
    storage.remove(KEYS.providerKey);
    storage.remove(KEYS.gate);
    storage.remove(KEYS.falena);
    return { cleared: true, transcript: true };
  }

  function removeRuns(ids, confirmed) {
    return deleteRuns(storage, { confirmed, ids });
  }

  function holdClosing(run) {
    pushClosing(storage, run);
  }

  return {
    receive,
    restore,
    stateSnapshot,
    getState: () => stateSnapshot(),
    getJournal: () => structuredClone(journal),
    getSignals: () => signals.slice(),
    isNero: () => nero,
    setCode,
    changeCode,
    openReplay,
    registryStatus,
    clearLocal,
    removeRuns,
    holdClosing,
    storage,
  };
}
