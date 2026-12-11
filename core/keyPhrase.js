import rules from '../config/rules.json' with { type: 'json' };
import { normalizeText, tokenize, wordCount } from './text.js';
import { properNames } from './names.js';

const LEMMAS = rules.keyPhrase.lemmas.map((item) => normalizeText(item));
const PRONOUNS = new Set(rules.keyPhrase.pronouns);
const KINSHIP = new Set(rules.keyPhrase.kinship.map((item) => normalizeText(item)));

export function knownProperNames(state) {
  const bag = [];
  const lines = [];
  if (state.profile?.q1) lines.push(state.profile.q1);
  if (state.profile?.q2) lines.push(state.profile.q2);
  lines.push(...state.saidInScene);
  for (const line of lines) bag.push(...properNames(line));
  return bag;
}

export function addresseesIn(text, state) {
  const tokens = tokenize(text);
  const found = [];
  for (const token of tokens) {
    if (PRONOUNS.has(token) || KINSHIP.has(token)) found.push(token);
  }
  const known = new Set(knownProperNames(state).map((name) => normalizeText(name)));
  for (const name of properNames(text)) {
    if (known.has(normalizeText(name))) found.push(normalizeText(name));
  }
  return found;
}

function hasLemma(text) {
  const norm = normalizeText(text);
  const tokens = tokenize(text);
  for (const lemma of LEMMAS) {
    if (lemma.includes(' ')) {
      if (norm.includes(lemma)) return true;
    } else if (tokens.includes(lemma)) return true;
  }
  return false;
}

function addressedToMeret(text, found) {
  const names = properNames(text).map((name) => normalizeText(name));
  if (names.includes('meret')) return true;
  return found.length > 0 && found.every((item) => item === 'meret');
}

export function keyPhraseCheck(state, input) {
  if (state.keyPhrase.said) return { said: false, repeat: true };
  if (wordCount(input) < rules.keyPhrase.minWords) return { said: false };
  if (!hasLemma(input)) return { said: false };
  const found = addresseesIn(input, state);
  const names = properNames(input).map((name) => normalizeText(name));
  const nonMeretName = names.some((name) => name !== 'meret' && found.includes(name));
  const kinship = found.some((item) => KINSHIP.has(item));
  if (state.room === 'plancia' && !nonMeretName && !kinship) return { said: false };
  if (addressedToMeret(input, found) && !nonMeretName && !kinship) return { said: false };
  const hasPronoun = found.some((item) => PRONOUNS.has(item));
  if (!hasPronoun && !nonMeretName && !kinship) return { said: false };
  if (addressedToMeret(input, found) && !nonMeretName && !kinship) return { said: false };
  return { said: true, text: String(input) };
}
