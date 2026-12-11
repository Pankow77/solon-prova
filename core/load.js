import rules from '../config/rules.json' with { type: 'json' };
import { normalizeText, tokenize } from './text.js';

const LEXICON = new Set(rules.lexicon);

function countLexicon(input) {
  const tokens = tokenize(input);
  let count = 0;
  for (const token of tokens) {
    if (LEXICON.has(token)) count += 1;
  }
  return count;
}

export function isEmptyInput(input) {
  return String(input ?? '').trim() === '';
}

export function isMonosyllable(input) {
  if (isEmptyInput(input)) return false;
  const tokens = tokenize(input);
  if (tokens.length !== 1) return false;
  return tokens[0].length <= 3;
}

export function updateLoad(load, input, { harm = null, repeated = false } = {}) {
  const per = rules.load.perWord;
  const capped = Math.min(rules.load.maxPerTurn, countLexicon(input) * per);
  let next = load + capped;
  if (isEmptyInput(input) || isMonosyllable(input)) next += rules.load.empty;
  if (repeated) next += rules.load.repeat;
  if (harm === 'ANY') next += rules.load.despair;
  if (harm === 'REQ') next = Math.max(next, rules.load.cameraThreshold);
  return clampLoad(next);
}

export function clampLoad(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function afterCamera(load) {
  const dropped = load + rules.load.cameraExit;
  return Math.max(rules.load.cameraMin, Math.min(rules.load.cameraMax, dropped));
}

export function samePhrase(previous, input) {
  if (!previous || isEmptyInput(input)) return false;
  return normalizeText(previous) === normalizeText(input);
}
