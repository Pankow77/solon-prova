import { normalizeText, tokenize } from '../core/text.js';

function stripMarkdown(text) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_#]+/g, '')
    .replace(/^\s*>\s?/gm, '');
}

function stripParens(text) {
  return text.replace(/\([^)]*\)/g, ' ').replace(/（[^）]*）/g, ' ');
}

function stripLists(text) {
  return text
    .split('\n')
    .filter((line) => !/^\s*(?:[-*•]|\d+[.)])\s+/.test(line))
    .join('\n');
}

function cutAtFirstQuestion(text) {
  const index = text.indexOf('?');
  if (index === -1) return text;
  return text.slice(0, index + 1);
}

function quoteMatches(inner, saidInScene) {
  const quoted = tokenize(inner);
  if (!quoted.length) return false;
  for (const line of saidInScene) {
    const source = tokenize(line);
    if (!source.length) continue;
    if (quoted.length === source.length && quoted.every((token, i) => token === source[i])) return true;
    for (let i = 0; i + quoted.length <= source.length; i += 1) {
      let ok = true;
      for (let j = 0; j < quoted.length; j += 1) {
        if (source[i + j] !== quoted[j]) {
          ok = false;
          break;
        }
      }
      if (ok && quoted.length >= 2) return true;
    }
  }
  return false;
}

function stripUnmatchedQuotes(text, saidInScene) {
  const pattern = /«([^»]*)»|“([^”]*)”|"([^"]*)"/g;
  return text.replace(pattern, (full, a, b, c) => {
    const inner = a ?? b ?? c ?? '';
    return quoteMatches(inner, saidInScene) ? full : '';
  });
}

export function sanitize(text, saidInScene = [], { limitWords = 45 } = {}) {
  let next = String(text ?? '');
  next = stripLists(next);
  next = stripMarkdown(next);
  next = stripParens(next);
  next = cutAtFirstQuestion(next);
  next = stripUnmatchedQuotes(next, saidInScene);
  next = next.replace(/\s+/g, ' ').trim();
  if (limitWords) {
    const words = next.split(/\s+/).filter(Boolean);
    if (words.length > limitWords) {
      const mark = words.findIndex((word) => word.includes('?'));
      if (mark >= 0 && mark >= limitWords) {
        const head = words.slice(Math.max(0, mark - (limitWords - 1)), mark);
        next = [...head, words[mark]].join(' ');
      } else {
        next = words.slice(0, limitWords).join(' ');
      }
    }
  }
  return next;
}

export function normalizeForScan(text) {
  return normalizeText(text);
}
