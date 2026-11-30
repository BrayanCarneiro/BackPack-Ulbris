// getRandomValues also works over HTTP on a local network, where randomUUID
// may be unavailable. Do not consume the seeded gameplay random generator.
export function createId() {
  return globalThis.crypto.randomUUID?.()
    ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
