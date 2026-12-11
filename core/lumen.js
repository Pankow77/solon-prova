/** Il Lumen scende soltanto. Non esiste una chiamata che lo aumenti. */

export function consume(lumen) {
  const current = Number.isFinite(lumen) ? lumen : 0;
  if (current <= 0) return 0;
  return current - 1;
}

export function applyDrops(lumen, times) {
  let value = lumen;
  for (let i = 0; i < times; i += 1) value = consume(value);
  return value;
}
