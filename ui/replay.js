import copy from '../config/ui.replay.it.json' with { type: 'json' };

export const REPLAY_NOTE = 'TODO (grafica e posizione da Cristiano, rifinitura Rafael)';

export function replayCopy() {
  return copy;
}

/** Lastra di prova. Le coordinate sono quelle indicate per questa prova, non chiudono il TODO. */
export const GLASS = { x: 235 / 1792, y: 92 / 1008, w: 1315 / 1792, h: 803 / 1008 };

export function mothOpacity(progress) {
  const t = Math.min(1, Math.max(0, progress));
  return Math.max(0.1, 0.95 - 0.75 * t);
}
