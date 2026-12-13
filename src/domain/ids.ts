/**
 * Skapar ett slumpmässigt UUID (version 4).
 *
 * crypto.randomUUID finns bara i "säkra" sammanhang (https eller localhost).
 * När du testar via datorns IP-adress på det lokala nätverket (http://192.168…)
 * saknas den, så då bygger vi ett UUID själva med crypto.getRandomValues.
 */
export function newId(): string {
  const c = globalThis.crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();

  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  // Sätt versions- och variantbitar enligt RFC 4122.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
