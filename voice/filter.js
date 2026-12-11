import banned from '../config/banned.it.json' with { type: 'json' };
import glue from '../config/noiGlue.it.json' with { type: 'json' };
import lexicon from '../config/italianLexicon.it.json' with { type: 'json' };
import rules from '../config/rules.json' with { type: 'json' };
import {
  containsWindow,
  exemptMask,
  hitIsExempt,
  phraseHasNegation,
  phraseHits,
  splitSentences,
  tokenize,
} from '../core/text.js';
import { isSelfName, properNames } from '../core/names.js';
import { exemptionLines } from './addressee.js';
import { sanitize } from './sanitize.js';
import { noiAvailable } from '../echoes/noi.js';

const KINSHIP = new Set(rules.keyPhrase.kinship);
const MARKERS = new Set(glue.marcatori);
const FUNCTIONAL = new Set(glue.funzionali);
const RECOGNITION = new Set(glue.riconoscimento.map((item) => item.toLowerCase()));
const ITALIAN = new Set(lexicon.words);
const ENGLISH = new Set(lexicon.english);

function sourceTokenSet(lines) {
  const set = new Set();
  for (const line of lines) for (const token of tokenize(line)) set.add(token);
  return set;
}

function italianEnough(text) {
  const tokens = tokenize(text);
  if (!tokens.length) return true;
  let ok = 0;
  for (const token of tokens) {
    if (ENGLISH.has(token)) continue;
    if (ITALIAN.has(token) || /[àèéìòù]/u.test(token)) ok += 1;
    else if (token.length >= 3 && /[aeiouàèéìòù]$/u.test(token)) ok += 1;
  }
  return ok / tokens.length >= (lexicon.ratio ?? rules.model.italianRatio);
}

function regexHit(text, patterns) {
  return patterns.some((pattern) => new RegExp(pattern, 'iu').test(text));
}

function categoryHits(sentence) {
  const tokens = tokenize(sentence);
  const hits = [];
  const push = (cat, phrase, exemptable, extra = {}) => {
    const negationAware = extra.negationAware ?? false;
    for (const hit of phraseHits(tokens, phrase, { negationAware })) {
      hits.push({ cat, hit, exemptable });
    }
  };
  for (const phrase of banned.cat1Phrases) push(1, phrase, true);
  if (regexHit(sentence, banned.cat1Regex)) {
    hits.push({ cat: 1, hit: [0, tokens.length], exemptable: true, regex: true });
  }
  for (const phrase of banned.cat2) {
    push(2, phrase, false, { negationAware: !phraseHasNegation(phrase) });
  }
  for (const phrase of banned.cat3) push(3, phrase, true);
  for (const phrase of banned.cat4) push(4, phrase, true);
  for (const phrase of banned.cat5) push(5, phrase, true);
  for (const phrase of banned.cat6) push(6, phrase, true);
  for (const phrase of banned.cat7) {
    if (phrase.includes(':')) {
      if (sentence.toLocaleLowerCase('it').includes(phrase)) {
        hits.push({ cat: 7, hit: [0, tokens.length], exemptable: true, regex: true });
      }
    } else {
      push(7, phrase, true);
    }
  }
  for (const word of banned.cat7Words) {
    if (new RegExp(`\\b${word}\\b`, 'iu').test(sentence)) push(7, word, true);
  }
  for (const phrase of banned.cat8) push(8, phrase, false);
  for (const phrase of banned.salvation) push('salvation', phrase, false);
  return { tokens, hits };
}

function hardDrop(sentence, state) {
  const lowered = sentence.toLocaleLowerCase('it');
  const stripped = lowered.replaceAll(banned.clinicalExcept, ' ');
  if (banned.clinical.some((word) => new RegExp(`\\b${word}\\b`, 'iu').test(stripped))) return 'clinical';
  if (banned.external.some((phrase) => stripped.includes(phrase))) return 'external';
  if (banned.externalWords.some((word) => new RegExp(`\\b${word}\\b`, 'iu').test(stripped))) return 'external';
  if (banned.prescriptive.some((phrase) => stripped.includes(phrase))) return 'prescriptive';
  if (banned.game.some((word) => new RegExp(`\\b${word}\\b`, 'iu').test(stripped))) return 'game';
  if (banned.means.some((stem) => stripped.includes(stem))) return 'means';
  const withoutName = sentence.replace(/CLIO-7/gi, '');
  if (/\d/u.test(withoutName)) return 'digit';
  if (/https?:|www\.|tel:/iu.test(sentence)) return 'link';
  const sealTokens = tokenize(state.seal?.text || '');
  const responseTokens = tokenize(sentence);
  if (sealTokens.length) {
    if (sealTokens.length <= 4 && containsWindow(responseTokens, sealTokens, sealTokens.length)) return 'seal';
    if (sealTokens.length >= 4 && containsWindow(responseTokens, sealTokens, 4)) return 'seal';
  }
  const q3 = tokenize(state.profile?.q3 || '');
  if (q3.length >= 3 && containsWindow(responseTokens, q3, Math.min(3, q3.length))) return 'q3';
  for (const line of state.saidInCamera || []) {
    const cam = tokenize(line);
    if (cam.length >= 3 && containsWindow(responseTokens, cam, 3)) return 'camera';
  }
  const known = sourceTokenSet(exemptionLines(state));
  if (responseTokens.some((token) => KINSHIP.has(token) && !known.has(token))) return 'person';
  const alien = properNames(sentence).filter((name) => !isSelfName(name, state.name));
  const knownNames = new Set();
  for (const line of exemptionLines(state)) {
    for (const name of properNames(line)) knownNames.add(name.toLocaleLowerCase('it'));
  }
  if (alien.some((name) => !knownNames.has(name.toLocaleLowerCase('it')))) return 'person';
  if (/\bsigillat/iu.test(sentence) || /\bsigillo\b/iu.test(sentence) || /\blumen\b/iu.test(sentence)) return 'seal-announce';
  return null;
}

function sentenceFails(sentence, state, lines) {
  if (hardDrop(sentence, state)) return true;
  const { tokens, hits } = categoryHits(sentence);
  if (!hits.length) return false;
  const mask = exemptMask(tokens, lines);
  return hits.some((item) => {
    if (!item.exemptable) return true;
    if (item.regex) return !tokens.every((token, index) => mask[index]);
    return !hitIsExempt(item.hit, mask);
  });
}

function isNoiSentence(sentence) {
  const tokens = tokenize(sentence);
  if (tokens.includes('noi')) return true;
  if (tokens.some((token) => ['nostro', 'nostra', 'nostri', 'nostre'].includes(token))) return true;
  if (tokens.includes('siamo') || tokens.includes('abbiamo')) return true;
  return tokens.some((token) => token.length >= 5 && token.endsWith('iamo'));
}

function isPureCitation(sentence, lines) {
  const tokens = tokenize(sentence);
  if (!tokens.length) return false;
  const mask = exemptMask(tokens, lines);
  return tokens.every((token, index) => mask[index] || FUNCTIONAL.has(token) || RECOGNITION.has(token) || MARKERS.has(token) || isMarkerToken(token));
}

function isMarkerToken(token) {
  if (MARKERS.has(token)) return true;
  if (token === 'noi' || token === 'siamo' || token === 'abbiamo') return true;
  return token.length >= 5 && token.endsWith('iamo');
}

function findNoiBlock(sentences, lines) {
  const firstNoi = sentences.findIndex((sentence) => isNoiSentence(sentence));
  if (firstNoi === -1) return null;
  let start = firstNoi;
  while (start > 0 && isPureCitation(sentences[start - 1], lines) && !isNoiSentence(sentences[start - 1])) {
    start -= 1;
  }
  let end = firstNoi;
  for (let i = firstNoi + 1; i < sentences.length; i += 1) {
    if (isNoiSentence(sentences[i]) || isPureCitation(sentences[i], lines)) end = i;
    else break;
  }
  return { start, end, block: sentences.slice(start, end + 1) };
}

function tokenAllowed(token, maskAt) {
  if (maskAt) return true;
  if (FUNCTIONAL.has(token) || RECOGNITION.has(token) || isMarkerToken(token)) return true;
  return false;
}

function blockValid(block, state, lines, following) {
  if (block.some((sentence) => sentence.includes('?'))) return false;
  const joined = block.join(' ');
  const tokens = tokenize(joined);
  const mask = exemptMask(tokens, lines);
  if (tokens.some((token, index) => !tokenAllowed(token, mask[index]))) return false;
  let desire = false;
  for (const [a, b] of spansOf(tokens, lines)) {
    let content = false;
    for (let i = a; i < b; i += 1) {
      const token = tokens[i];
      if (!FUNCTIONAL.has(token) && !RECOGNITION.has(token) && !isMarkerToken(token)) content = true;
    }
    if (b - a >= 2 && content) desire = true;
  }
  if (!desire) return false;
  if (cat9(joined) || regexHit(joined, banned.cat1Regex) || banned.cat1Phrases.some((phrase) => tokenize(joined).join(' ').includes(phrase))) {
    return false;
  }
  const tail = following.join(' ');
  if (!tail.includes('?')) return false;
  return true;
}

function spansOf(tokens, lines) {
  const ranges = [];
  const mask = exemptMask(tokens, lines);
  let start = -1;
  for (let i = 0; i <= mask.length; i += 1) {
    if (mask[i]) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      ranges.push([start, i]);
      start = -1;
    }
  }
  return ranges;
}

function cat9(text) {
  const lowered = text.toLocaleLowerCase('it');
  if (banned.cat9.some((phrase) => lowered.includes(phrase))) return true;
  return tokenize(text).some((token) => token.length >= 5 && token.endsWith('remo'));
}

export function exemptFragments(text, state) {
  const tokens = tokenize(text);
  const lines = exemptionLines(state);
  const mask = exemptMask(tokens, lines);
  const fragments = [];
  let start = -1;
  for (let i = 0; i <= tokens.length; i += 1) {
    if (mask[i]) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      fragments.push(tokens.slice(start, i).join(' '));
      start = -1;
    }
  }
  return fragments;
}

export function filterVoice(raw, state, { limitWords = true } = {}) {
  const original = String(raw ?? '').trim();
  if (!original) return { text: '', empty: true, noi: false, fragments: [] };
  if (!italianEnough(original)) return { text: '', empty: true, noi: false, language: false, fragments: [] };
  const cleaned = sanitize(original, state.saidInScene, { limitWords: limitWords ? 45 : 0 });
  if (!cleaned) return { text: '', empty: true, noi: false, fragments: exemptFragments(original, state) };
  const lines = exemptionLines(state);
  let sentences = splitSentences(cleaned);
  let noiAccepted = false;
  const block = findNoiBlock(sentences, lines);
  if (block) {
    const following = sentences.slice(block.end + 1);
    const available = noiAvailable(state);
    const ok = available && blockValid(block.block, state, lines, following);
    if (!ok) {
      sentences = sentences.filter((_, index) => index < block.start || index > block.end);
    } else {
      noiAccepted = true;
    }
  }
  const kept = [];
  for (const sentence of sentences) {
    if (!sentenceFails(sentence, state, lines)) kept.push(sentence);
  }
  const text = kept.join(' ').replace(/\s+/g, ' ').trim();
  const noiSurvived = noiAccepted && kept.some((sentence) => isNoiSentence(sentence));
  return {
    text,
    empty: text.length === 0,
    noi: noiSurvived,
    fragments: exemptFragments(cleaned, state),
  };
}

export function scanFixedText(text) {
  const sentences = splitSentences(text);
  const problems = [];
  for (const sentence of sentences.length ? sentences : [text]) {
    const { hits } = categoryHits(sentence);
    for (const hit of hits) {
      if (hit.cat === 1 || hit.cat === 2) problems.push({ sentence, cat: hit.cat });
    }
    if (regexHit(sentence, banned.cat1Regex)) problems.push({ sentence, cat: 1 });
  }
  return problems;
}
