import flex from '../config/personFlex.it.json' with { type: 'json' };

const PRONOUNS = flex.pronouns;
const VERBS = flex.verbs;

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .toLocaleLowerCase('it')
    .replace(/[’ʼ′]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(value) {
  const norm = normalizeText(value);
  if (!norm) return [];
  const tokens = [];
  for (const piece of norm.split(' ')) {
    let core = piece.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
    if (!core) continue;
    const elision = core.match(/^([a-zàèéìòù]+)(')([\p{L}].*)$/u);
    if (elision) {
      tokens.push(`${elision[1]}'`);
      const rest = elision[3].replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
      if (rest) tokens.push(rest);
    } else {
      tokens.push(core);
    }
  }
  return tokens;
}

export function wordCount(value) {
  return String(value ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function flexMatch(playerToken, voiceToken) {
  const p = playerToken;
  const r = voiceToken;
  if (p === r) return true;
  if (PRONOUNS[p] === r) return true;
  if (VERBS[p] === r) return true;
  if (p.endsWith('mi') && r.endsWith('ti')) {
    const root = p.slice(0, -2);
    if (root.length >= 3 && root === r.slice(0, -2)) return true;
  }
  if (p.endsWith('co') && p.length >= 4) {
    const root = p.slice(0, -1);
    if (root.length >= 3 && r === `${p.slice(0, -2)}chi`) return true;
  }
  if (p.endsWith('go') && p.length >= 4) {
    const root = p.slice(0, -1);
    if (root.length >= 3 && r === `${p.slice(0, -2)}ghi`) return true;
  }
  if (p.endsWith('o') && r.endsWith('i') && p.length >= 4 && r.length >= 4) {
    const sp = p.slice(0, -1);
    const sr = r.slice(0, -1);
    if (sp.length >= 3 && sp === sr) return true;
  }
  return false;
}

export function splitSentences(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts.map((part) => part.trim()).filter(Boolean);
}

export function findSpans(responseTokens, sourceTokens) {
  const spans = [];
  if (!sourceTokens.length || !responseTokens.length) return spans;
  const minLen = sourceTokens.length === 1 ? 1 : 2;
  for (let i = 0; i < responseTokens.length; i += 1) {
    for (let j = 0; j < sourceTokens.length; j += 1) {
      let len = 0;
      while (
        i + len < responseTokens.length &&
        j + len < sourceTokens.length &&
        flexMatch(sourceTokens[j + len], responseTokens[i + len])
      ) {
        len += 1;
      }
      if (len >= minLen) spans.push([i, i + len]);
    }
  }
  return spans;
}

export function exemptMask(responseTokens, sourceLines) {
  const mask = responseTokens.map(() => false);
  for (const line of sourceLines) {
    const sourceTokens = tokenize(line);
    for (const [start, end] of findSpans(responseTokens, sourceTokens)) {
      for (let i = start; i < end; i += 1) mask[i] = true;
    }
  }
  return mask;
}

export function leaksSeal(line, sealText) {
  const source = tokenize(sealText);
  const response = tokenize(line);
  if (!source.length || !response.length) return false;
  if (normalizeText(line) === normalizeText(sealText)) return true;
  const need = source.length >= 4 ? 4 : source.length;
  return containsWindow(response, source, need);
}

export function containsWindow(responseTokens, sourceTokens, need) {
  if (!sourceTokens.length || need <= 0) return false;
  if (responseTokens.length < need || sourceTokens.length < need) return false;
  for (let i = 0; i + need <= responseTokens.length; i += 1) {
    for (let j = 0; j + need <= sourceTokens.length; j += 1) {
      let ok = true;
      for (let k = 0; k < need; k += 1) {
        if (!flexMatch(sourceTokens[j + k], responseTokens[i + k])) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

export function phraseHits(tokens, phrase, { negationAware = false } = {}) {
  const needle = tokenize(phrase);
  if (!needle.length) return [];
  const hits = [];
  for (let i = 0; i + needle.length <= tokens.length; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (tokens[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (negationAware) {
      const prev = i > 0 ? tokens[i - 1] : '';
      if (prev === 'non' || prev === 'mai') continue;
    }
    hits.push([i, i + needle.length]);
  }
  return hits;
}

export function phraseHasNegation(phrase) {
  const tokens = tokenize(phrase);
  return tokens.includes('non') || normalizeText(phrase).includes('come se non');
}

export function hitIsExempt(hit, mask) {
  for (let i = hit[0]; i < hit[1]; i += 1) {
    if (!mask[i]) return false;
  }
  return true;
}

export function clone(value) {
  return structuredClone(value);
}
