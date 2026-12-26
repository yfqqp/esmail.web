const NODE_ID_SUFFIX = /^[a-f0-9]{16}$/;

export function createEditorNodeId(version, cryptoSource = globalThis.crypto) {
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("A positive editor document version is required.");
  if (!cryptoSource || typeof cryptoSource !== "object") throw new Error("Secure random generation is unavailable.");
  let suffix;
  if (typeof cryptoSource.randomUUID === "function") {
    suffix = cryptoSource.randomUUID().replaceAll("-", "").slice(0, 16).toLowerCase();
  } else if (typeof cryptoSource.getRandomValues === "function") {
    const bytes = cryptoSource.getRandomValues(new Uint8Array(8));
    if (!(bytes instanceof Uint8Array) || bytes.length !== 8) throw new Error("Secure random generation returned invalid bytes.");
    suffix = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  } else throw new Error("Secure random generation is unavailable.");
  if (!NODE_ID_SUFFIX.test(suffix)) throw new Error("Secure random generation returned an invalid identifier.");
  return `node-${version}-${suffix}`;
}
