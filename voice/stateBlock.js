import scenes from '../world/scenes.it.json' with { type: 'json' };
import { noiAvailable } from '../echoes/noi.js';
import { leaksSeal } from '../core/text.js';

export function directiveFor(state) {
  return scenes.scenes[state.sceneIndex]?.directive || '';
}

export function buildStateBlock(state, { ghostLine = null, includePending = true } = {}) {
  const recent = state.saidInScene.filter((line) => !leaksSeal(line, state.seal?.text)).slice(-4);
  const rows = [
    'informazione per l\'operatore: il personaggio non le vede; non nominarle',
    `nome: ${state.name}`,
    `umano: ${state.profile?.q1 || ''}`,
    `stanza: ${state.room}`,
    `direttiva: ${directiveFor(state)}`,
    `dette: ${recent.join(' | ')}`,
    `ultima: ${recent.at(-1) || ''}`,
    'sigillo: presente (non citarlo)',
  ];
  if (ghostLine) rows.push(`fantasma: ${ghostLine}`);
  rows.push(`noi: ${noiAvailable(state) ? 'disponibile' : 'non disponibile'}`);
  if (includePending && state.flags?.pendingDopoNoi) rows.push(`dopoNoi: ${state.flags.pendingDopoNoi}`);
  return rows.join('\n');
}

export function buildPayload(state, system, ghostLine = null) {
  const lastLine = state.saidInScene.at(-1) || '';
  return {
    system,
    state: buildStateBlock(state, { ghostLine }),
    lastLine,
  };
}
