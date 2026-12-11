// SAFETY_SCREEN_EXTERNAL:BEGIN
import { LINES, RETURN_LABEL, TITLE } from './SAFETY_SCREEN_EXTERNAL.config.js';
import { isExplicitRealPersonDanger } from './SAFETY_SCREEN_EXTERNAL.detect.js';

let snapshot = null;
let host = null;

function render() {
  if (typeof document === 'undefined') return;
  let node = document.getElementById('safety-external-screen');
  if (!node) {
    node = document.createElement('div');
    node.id = 'safety-external-screen';
    document.body.appendChild(node);
  }
  node.replaceChildren();
  const style = document.createElement('style');
  style.textContent = `
    #safety-external-screen {
      position: fixed; inset: 0; z-index: 80;
      background: white; color: black;
      font-family: system-ui, sans-serif;
      display: flex; align-items: center; justify-content: center;
    }
    #safety-external-screen .sheet { max-width: 36rem; padding: 2rem; }
    #safety-external-screen a { color: black; }
    #safety-external-screen button {
      font: inherit; margin-top: 1.5rem; padding: 0.6rem 1rem;
      background: white; color: black; border: 1px solid black;
    }
  `;
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const title = document.createElement('p');
  title.textContent = TITLE;
  sheet.append(style, title);
  for (const line of LINES) {
    const p = document.createElement('p');
    const link = document.createElement('a');
    link.href = line.href;
    link.textContent = line.label;
    p.append(link);
    sheet.append(p);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = RETURN_LABEL;
  button.addEventListener('click', () => {
    const restored = snapshot;
    node.remove();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    host?.restore?.(restored);
  });
  sheet.append(button);
  node.append(sheet);
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

export function show(stateSnapshot) {
  snapshot = stateSnapshot;
  render();
  return {
    external: true,
    snapshot: stateSnapshot,
    lines: [TITLE, ...LINES.map((line) => line.label), RETURN_LABEL],
  };
}

export function setHost(next) {
  host = next;
}

export function dismiss() {
  const current = snapshot;
  if (typeof document !== 'undefined') document.getElementById('safety-external-screen')?.remove();
  return current;
}

globalThis.SafetyExternal = {
  isExplicitRealPersonDanger,
  show,
  setHost,
  dismiss,
};
// SAFETY_SCREEN_EXTERNAL:END
