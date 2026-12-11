import lines from '../world/lines.it.json' with { type: 'json' };
import { normalizeText } from '../core/text.js';

const ROOMS = new Set(['ponte', 'condotto', 'plancia']);

function wantsStamp(input) {
  const text = normalizeText(input);
  if (!text) return false;
  if (text.includes('non firmo')) return false;
  if (text.includes('strappo il verbale')) return false;
  if (text.includes('lascio il verbale')) return false;
  return /(^| )firmo( |$)/.test(text) || /(^| )accetto( |$)/.test(text) || /(^| )coerenza( |$)/.test(text);
}

export const meret = {
  id: 'meret',
  rooms: [...ROOMS],
  onScene(state) {
    if (!ROOMS.has(state.room)) return null;
    const handwritten = state.saidInScene.filter(Boolean);
    return {
      name: state.name,
      lines: handwritten,
    };
  },
  onInput(state, input) {
    if (!ROOMS.has(state.room) || state.meretStamped) return null;
    if (!wantsStamp(input)) return null;
    return { stamped: true, line: lines.meretStamp };
  },
};
