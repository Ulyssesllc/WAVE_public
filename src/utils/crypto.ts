import * as idb from 'idb-keyval';

const ALGO_NAME = 'RSA-OAEP';

export async function generateKeyPair() {
  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: ALGO_NAME,
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );
  return keyPair;
}

export async function exportPublicKey(key: CryptoKey) {
  const exported = await window.crypto.subtle.exportKey("jwk", key);
  return JSON.stringify(exported);
}

export async function importPublicKey(jwkString: string) {
  const jwk = JSON.parse(jwkString);
  return await window.crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: ALGO_NAME, hash: "SHA-256" },
    true,
    ["encrypt"]
  );
}

export async function storePrivateKey(uid: string, key: CryptoKey) {
  // Export private key as JWK and store as JSON string so it persists across sessions
  try {
    const jwk = await window.crypto.subtle.exportKey("jwk", key);
    await idb.set(`privKey_${uid}`, JSON.stringify(jwk));
  } catch (e) {
    // Fallback: attempt to store raw object (older behavior)
    await idb.set(`privKey_${uid}`, key);
  }
}

export async function getPrivateKey(uid: string): Promise<CryptoKey | undefined> {
  const stored = await idb.get(`privKey_${uid}`);
  if (!stored) return undefined;

  // If stored as a JSON stringified JWK, parse and import it
  try {
    const jwk = typeof stored === 'string' ? JSON.parse(stored) : stored;
    const privKey = await window.crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: ALGO_NAME, hash: "SHA-256" },
      true,
      ["decrypt"]
    );
    return privKey;
  } catch (e) {
    // If import fails, it might already be a CryptoKey stored (fallback), return as-is
    try {
      return stored as CryptoKey;
    } catch (err) {
      console.error('Could not retrieve private key from storage', err);
      return undefined;
    }
  }
}

export async function encryptSymmetricKey(symmetricKeyRaw: ArrayBuffer, publicKey: CryptoKey) {
  const encrypted = await window.crypto.subtle.encrypt(
    { name: ALGO_NAME },
    publicKey,
    symmetricKeyRaw
  );
  return arrayBufferToBase64(encrypted);
}

export async function decryptSymmetricKey(encryptedKeyBase64: string, privateKey: CryptoKey) {
  const encrypted = base64ToArrayBuffer(encryptedKeyBase64);
  try {
    const decryptedRaw = await window.crypto.subtle.decrypt(
      { name: ALGO_NAME },
      privateKey,
      encrypted
    );
    return await window.crypto.subtle.importKey(
      "raw",
      decryptedRaw,
      { name: "AES-GCM" },
      true,
      ["encrypt", "decrypt"]
    );
  } catch (err) {
    console.error('decryptSymmetricKey failed', { err, encryptedLength: (encrypted && (encrypted as ArrayBuffer).byteLength) || 0 });
    throw err;
  }
}

export async function generateSymmetricKey() {
  const key = await window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const raw = await window.crypto.subtle.exportKey("raw", key);
  return { key, raw };
}

export async function encryptText(key: CryptoKey, text: string) {
  const enc = new TextEncoder();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(text)
  );

  const ivBase64 = arrayBufferToBase64(iv.buffer);
  const ctBase64 = arrayBufferToBase64(ciphertext);
  return `${ivBase64}:${ctBase64}`;
}

export async function decryptText(key: CryptoKey, encryptedStr: string) {
  const [ivBase64, ctBase64] = encryptedStr.split(':');
  if (!ivBase64 || !ctBase64) throw new Error("Invalid encrypted text format");

  const ivBuf = base64ToArrayBuffer(ivBase64);
  const ciphertext = base64ToArrayBuffer(ctBase64);

  try {
    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuf) },
      key,
      ciphertext
    );
    const dec = new TextDecoder();
    return dec.decode(decrypted);
  } catch (err) {
    console.error('decryptText failed', { err, ivLength: (ivBuf && (ivBuf as ArrayBuffer).byteLength) || 0, ctLength: (ciphertext && (ciphertext as ArrayBuffer).byteLength) || 0 });
    throw err;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function base64ToArrayBuffer(base64: string) {
  // Normalize URL-safe base64 and padding before decoding
  const normalize = (b: string) => {
    let s = b.replace(/-/g, '+').replace(/_/g, '/');
    const pad = s.length % 4;
    if (pad === 2) s += '==';
    else if (pad === 3) s += '=';
    else if (pad === 1) s = s.slice(0, -1); // unlikely, but trim bad padding
    return s;
  };
  const binary_string = window.atob(normalize(base64));
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes.buffer;
}
