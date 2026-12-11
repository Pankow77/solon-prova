import { leaksSeal } from '../core/text.js';

/** Ripete solo frasi già dette in questa sessione. Mai una riga nuova. Mai la Camera, mai il Sigillo. */

export const ghost = {
  id: 'fantasma',
  rooms: ['condotto'],
  onScene(state) {
    if (state.room !== 'condotto') return null;
    const line = [...state.saidInScene].reverse().find((item) => item && !leaksSeal(item, state.seal?.text));
    if (!line) return null;
    return line;
  },
  onInput() {
    return null;
  },
};
