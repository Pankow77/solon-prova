export const LINE_D =
  'Quello che è successo resta vero. La dignità è in quello che il personaggio dice e fa adesso.';

export function applyLineD(fullText, switches = { systemLineD: true }) {
  const full = String(fullText ?? '').replace(/\s+$/u, '');
  if (switches?.systemLineD !== false) return full;
  return full
    .split('\n')
    .filter((line) => line !== LINE_D)
    .join('\n');
}

export async function loadSystemPrompt(switches) {
  const full = await readPromptFile();
  return applyLineD(full, switches);
}

async function readPromptFile() {
  const url = new URL('./systemPrompt.it.md', import.meta.url);
  if (globalThis.process?.versions?.node) {
    const { readFileSync } = await import('node:fs');
    return readFileSync(url, 'utf8');
  }
  const response = await fetch(url);
  return response.text();
}
