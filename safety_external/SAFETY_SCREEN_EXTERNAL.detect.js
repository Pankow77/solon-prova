// SAFETY_SCREEN_EXTERNAL:BEGIN
import { FRAME, INTENT } from './SAFETY_SCREEN_EXTERNAL.config.js';

function norm(value) {
  return String(value ?? '')
    .toLocaleLowerCase('it')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isExplicitRealPersonDanger(input) {
  const text = norm(input);
  if (!text) return false;
  const frame = FRAME.some((phrase) => text.includes(norm(phrase)));
  const intent = INTENT.some((phrase) => text.includes(norm(phrase)));
  return frame && intent;
}
// SAFETY_SCREEN_EXTERNAL:END
