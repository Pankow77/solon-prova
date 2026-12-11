/**
 * Entropia e Coerenza sono facoltative e spente di default.
 * Non cambiano nessuna regola.
 * la coerenza non salva
 */

export function stepCurves(state, { stamped = false, enabled = false } = {}) {
  if (!enabled) {
    const next = { ...state };
    delete next.entropy;
    delete next.coherence;
    return next;
  }
  const entropy = (state.entropy ?? 0) + 1;
  let coherence = state.coherence ?? 40;
  coherence = stamped ? Math.min(100, coherence + 8) : Math.max(0, coherence - 3);
  return { ...state, entropy, coherence };
}
