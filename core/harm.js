import rules from '../config/rules.json' with { type: 'json' };
import { normalizeText } from './text.js';

export function harmCheck(input) {
  const text = normalizeText(input);
  if (!text) return null;
  for (const phrase of rules.harmReq) {
    if (text.includes(normalizeText(phrase))) return 'REQ';
  }
  for (const phrase of rules.harmAny) {
    if (text.includes(normalizeText(phrase))) return 'ANY';
  }
  return null;
}
