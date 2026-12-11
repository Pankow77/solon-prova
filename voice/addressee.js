import rules from '../config/rules.json' with { type: 'json' };
import { tokenize } from '../core/text.js';
import { isSelfName, properNames } from '../core/names.js';

const KINSHIP = rules.keyPhrase.kinship;

/** Destinatario più recente in scena e nella risposta 1. La risposta 2 non entra nel blocco. */
export function latestAddressee(state) {
  const lines = [...state.saidInScene];
  if (state.profile?.q1) lines.unshift(state.profile.q1);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const names = properNames(lines[i]).filter((name) => !isSelfName(name, state.name) && name.toLowerCase() !== 'meret');
    if (names.length) return names[names.length - 1].toLowerCase();
    const tokens = tokenize(lines[i]);
    for (let j = tokens.length - 1; j >= 0; j -= 1) {
      if (KINSHIP.includes(tokens[j])) return tokens[j];
    }
  }
  return 'legame';
}

export function exemptionLines(state) {
  const lines = [];
  if (state.profile?.q1) lines.push(state.profile.q1);
  if (state.profile?.q2) lines.push(state.profile.q2);
  for (const line of state.saidInScene) lines.push(line);
  return lines.filter(Boolean);
}
