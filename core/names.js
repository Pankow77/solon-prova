import commonWords from '../config/commonWords.it.json' with { type: 'json' };
import { normalizeText, tokenize } from './text.js';

const COMMON = new Set(commonWords.map((word) => normalizeText(word)));

function isCapitalWord(raw) {
  return /^[\p{Lu}][\p{L}'’\-]*$/u.test(raw);
}

export function properNames(value) {
  const text = String(value ?? '').normalize('NFC').replace(/[’ʼ]/g, "'");
  if (!text.trim()) return [];
  const names = [];
  const re = /[\p{L}'’\-]+/gu;
  let match;
  let lastEnd = 0;
  const seenStarts = [];
  while ((match = re.exec(text))) {
    const raw = match[0];
    const index = match.index;
    const before = text.slice(0, index);
    const after = text.slice(index + raw.length);
    const prevChar = before.replace(/\s+$/u, '').slice(-1);
    const atLineStart = before.trim() === '';
    const afterQuote = /[«“"]$/u.test(before.replace(/\s+$/u, ''));
    const afterSentence = prevChar === '.' || prevChar === '!' || prevChar === '?' || before.trimEnd().endsWith('…') || afterQuote;
    const followedByComma = /^,/u.test(after);
    if (!isCapitalWord(raw)) {
      lastEnd = index + raw.length;
      continue;
    }
    const bare = raw.replace(/[^\p{L}]/gu, '');
    if (!bare || /\d/u.test(raw)) continue;
    if (atLineStart || afterSentence) {
      if (followedByComma && !COMMON.has(normalizeText(bare))) names.push(bare);
    } else {
      names.push(bare);
    }
    seenStarts.push(lastEnd);
    lastEnd = index + raw.length;
  }
  return names;
}

export function selfTokens(name) {
  return new Set(tokenize(name));
}

export function isSelfName(token, name) {
  return selfTokens(name).has(normalizeText(token));
}
