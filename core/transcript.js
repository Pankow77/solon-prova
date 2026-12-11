/** Registro integrale. Lo scrivono solo l'interfaccia e il sigillo. Il motore non lo rilegge. */

export function createJournal(runId) {
  return { runId, lines: [] };
}

export function appendLine(journal, entry) {
  const lines = journal.lines.concat({
    n: entry.n,
    register: entry.register,
    role: entry.role,
    text: entry.text,
  });
  return { ...journal, lines };
}
