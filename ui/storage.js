export function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get(key) {
      return data.has(key) ? data.get(key) : null;
    },
    set(key, value) {
      data.set(key, String(value));
    },
    remove(key) {
      data.delete(key);
    },
    keys() {
      return [...data.keys()];
    },
    dump() {
      return Object.fromEntries(data);
    },
  };
}

export function browserStorage() {
  return {
    get(key) {
      return localStorage.getItem(key);
    },
    set(key, value) {
      localStorage.setItem(key, String(value));
    },
    remove(key) {
      localStorage.removeItem(key);
    },
    keys() {
      return Object.keys(localStorage);
    },
    dump() {
      const out = {};
      for (const key of Object.keys(localStorage)) out[key] = localStorage.getItem(key);
      return out;
    },
  };
}

export const KEYS = {
  state: 'solon.state',
  journal: 'solon.journal',
  checkpoint: 'solon.checkpoint',
  closing: 'solon.closing',
  vault: 'solon.vault',
  attempts: 'solon.attempts',
  held: 'solon.held',
  gate: 'solon.gate',
  falena: 'solon.falenaVista',
  providerKey: 'solon.providerKey',
};
