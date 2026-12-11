import { KEYS } from './storage.js';

export const KDF_ITERATIONS = 600000;
const WAIT_CAP = 15 * 60;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToB64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function b64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readJson(storage, key, fallback) {
  const raw = storage.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function waitSeconds(fails) {
  if (fails < 5) return 0;
  return Math.min(WAIT_CAP, 30 * 2 ** (fails - 5));
}

export function assessCode(value) {
  return /^\d{4,8}$/.test(String(value ?? '')) ? 'ok' : 'format';
}

async function deriveAes(code, salt) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(String(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function aesEncrypt(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(data)) };
}

async function aesDecrypt(key, packed) {
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(packed.iv) },
    key,
    b64ToBytes(packed.data),
  );
  return new Uint8Array(clear);
}

function attemptsOf(storage) {
  return readJson(storage, KEYS.attempts, { fails: 0, until: 0 });
}

export function vaultExists(storage) {
  return Boolean(storage.get(KEYS.vault));
}

export function readClosing(storage) {
  return readJson(storage, KEYS.closing, []);
}

export function attemptStatus(storage, now) {
  const attempts = attemptsOf(storage);
  const wait = Math.max(0, (attempts.until || 0) - now);
  return { ...attempts, wait, locked: wait > 0 };
}

async function wrapRun(publicKey, run) {
  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const body = await aesEncrypt(aes, encoder.encode(JSON.stringify(run)));
  const wrapped = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, rawKey);
  return { id: run.id, iv: body.iv, data: body.data, wrappedKey: bytesToB64(new Uint8Array(wrapped)) };
}

async function importPublic(spkiB64) {
  return crypto.subtle.importKey('spki', b64ToBytes(spkiB64), { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['encrypt']);
}

async function importPrivate(pkcs8) {
  return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['decrypt']);
}

export async function sealWithNewCode(storage, code, runs) {
  if (assessCode(code) !== 'ok') return { ok: false, reason: 'format' };
  const pair = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['encrypt', 'decrypt'],
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const aes = await deriveAes(code, salt);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const privatePacked = await aesEncrypt(aes, pkcs8);
  const publicKey = bytesToB64(new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)));
  const sealedRuns = [];
  for (const run of runs) sealedRuns.push(await wrapRun(pair.publicKey, run));
  storage.set(KEYS.vault, JSON.stringify({
    v: 1,
    kdf: { iterations: KDF_ITERATIONS, salt: bytesToB64(salt) },
    publicKey,
    privateKey: privatePacked,
    runs: sealedRuns,
  }));
  storage.remove(KEYS.closing);
  storage.set(KEYS.attempts, JSON.stringify({ fails: 0, until: 0 }));
  return { ok: true };
}

/** Ri-cifratura completa. Senza il codice vecchio non si cambia nulla: si può solo cancellare. */
export async function changeCode(storage, oldCode, nextCode, now = Date.now()) {
  if (assessCode(nextCode) !== 'ok') return { ok: false, reason: 'format' };
  const opened = await openVault(storage, oldCode, now);
  if (!opened.ok) return opened;
  const pair = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['encrypt', 'decrypt'],
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const aes = await deriveAes(nextCode, salt);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const privatePacked = await aesEncrypt(aes, pkcs8);
  const publicKey = bytesToB64(new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)));
  const sealedRuns = [];
  for (const run of opened.runs) sealedRuns.push(await wrapRun(pair.publicKey, run));
  storage.set(KEYS.vault, JSON.stringify({
    v: 1,
    kdf: { iterations: KDF_ITERATIONS, salt: bytesToB64(salt) },
    publicKey,
    privateKey: privatePacked,
    runs: sealedRuns,
  }));
  storage.set(KEYS.attempts, JSON.stringify({ fails: 0, until: 0 }));
  return { ok: true };
}

export async function sealAnother(storage, run) {
  const vault = readJson(storage, KEYS.vault, null);
  if (!vault?.publicKey) return { ok: false, reason: 'nocode' };
  const publicKey = await importPublic(vault.publicKey);
  vault.runs.push(await wrapRun(publicKey, run));
  storage.set(KEYS.vault, JSON.stringify(vault));
  storage.remove(KEYS.closing);
  return { ok: true };
}

async function decryptRuns(vault, code) {
  const salt = b64ToBytes(vault.kdf.salt);
  const aes = await deriveAes(code, salt);
  const pkcs8 = await aesDecrypt(aes, vault.privateKey);
  const privateKey = await importPrivate(pkcs8);
  const runs = [];
  for (const packed of vault.runs) {
    const rawKey = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, b64ToBytes(packed.wrappedKey)));
    const contentKey = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const clear = await aesDecrypt(contentKey, packed);
    runs.push(JSON.parse(decoder.decode(clear)));
  }
  return runs;
}

export async function openVault(storage, code, now = Date.now()) {
  const status = attemptStatus(storage, now);
  if (status.locked) return { ok: false, reason: 'wait', wait: status.wait };
  const vault = readJson(storage, KEYS.vault, null);
  if (!vault) return { ok: false, reason: 'empty' };
  try {
    const runs = await decryptRuns(vault, code);
    storage.set(KEYS.attempts, JSON.stringify({ fails: 0, until: 0 }));
    return { ok: true, runs };
  } catch {
    const fails = status.fails + 1;
    const wait = waitSeconds(fails);
    storage.set(KEYS.attempts, JSON.stringify({ fails, until: now + wait * 1000 }));
    return { ok: false, reason: 'wrong', wait };
  }
}

export function deleteRuns(storage, { confirmed = false, ids = null } = {}) {
  if (confirmed !== true) return { ok: false, reason: 'confirm' };
  const vault = readJson(storage, KEYS.vault, null);
  const closing = readClosing(storage);
  if (!vault && !closing.length) return { ok: true, emptied: true };
  if (!vault) {
    const left = ids == null ? [] : closing.filter((run) => !ids.includes(run.id));
    if (!left.length) storage.remove(KEYS.closing);
    else storage.set(KEYS.closing, JSON.stringify(left));
    return { ok: true, emptied: left.length === 0 };
  }
  const left = ids == null ? [] : vault.runs.filter((run) => !ids.includes(run.id));
  let closingLeft = closing;
  if (ids == null) closingLeft = [];
  else closingLeft = closing.filter((run) => !ids.includes(run.id));
  if (!left.length && !closingLeft.length) {
    storage.remove(KEYS.vault);
    storage.remove(KEYS.closing);
    storage.remove(KEYS.attempts);
    storage.remove(KEYS.held);
    return { ok: true, emptied: true };
  }
  vault.runs = left;
  storage.set(KEYS.vault, JSON.stringify(vault));
  if (closingLeft.length) storage.set(KEYS.closing, JSON.stringify(closingLeft));
  else storage.remove(KEYS.closing);
  return { ok: true, emptied: false };
}

export function pushClosing(storage, run) {
  const closing = readClosing(storage);
  closing.push(run);
  storage.set(KEYS.closing, JSON.stringify(closing));
}

export async function commitClosedRun(storage, run) {
  if (vaultExists(storage)) return sealAnother(storage, run);
  pushClosing(storage, run);
  return { ok: true, sealed: false };
}
