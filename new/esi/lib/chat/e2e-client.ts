/**
 * Client-side E2E for direct Chains (Web Crypto).
 * Private key never leaves IndexedDB. Server only stores e2e:v1 ciphertext.
 */

import { E2E_BODY_PREFIX, isE2eEncryptedBody } from "@/lib/chat/e2e-envelope";

const IDB_NAME = "esi-e2e-v1";
const IDB_STORE = "keys";
const ID_KEY = "identity";

export type E2ePublicJwk = JsonWebKey;

function b64url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function generateIdentity(): Promise<{
  publicJwk: E2ePublicJwk;
  privateJwk: JsonWebKey;
}> {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicJwk, privateJwk };
}

export async function ensureE2eIdentity(): Promise<E2ePublicJwk> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    throw new Error("Web Crypto unavailable");
  }
  const existing = (await idbGet(ID_KEY)) as
    | { publicJwk: E2ePublicJwk; privateJwk: JsonWebKey }
    | undefined;
  if (existing?.publicJwk && existing?.privateJwk) return existing.publicJwk;
  const created = await generateIdentity();
  await idbSet(ID_KEY, created);
  return created.publicJwk;
}

async function loadPrivateKey(): Promise<CryptoKey> {
  const existing = (await idbGet(ID_KEY)) as
    | { publicJwk: E2ePublicJwk; privateJwk: JsonWebKey }
    | undefined;
  if (!existing?.privateJwk) {
    await ensureE2eIdentity();
    return loadPrivateKey();
  }
  return crypto.subtle.importKey(
    "jwk",
    existing.privateJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveBits"],
  );
}

async function importPeerPublic(jwk: E2ePublicJwk): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
}

async function deriveThreadKey(
  peerPublicJwk: E2ePublicJwk,
  threadId: string,
): Promise<CryptoKey> {
  const privateKey = await loadPrivateKey();
  const peerKey = await importPeerPublic(peerPublicJwk);
  const bits = await crypto.subtle.deriveBits(
    { name: "ECDH", public: peerKey },
    privateKey,
    256,
  );
  const baseKey = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const salt = new TextEncoder().encode(`esi-e2e-thread:${threadId}`);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt,
      info: new TextEncoder().encode("aes-gcm"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypt plaintext for a direct Chain. Returns e2e:v1 envelope. */
export async function encryptE2eForPeer(
  plaintext: string,
  peerPublicJwk: E2ePublicJwk,
  threadId: string,
): Promise<string> {
  const key = await deriveThreadKey(peerPublicJwk, threadId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return `${E2E_BODY_PREFIX}${b64url(iv)}.${b64url(cipher)}`;
}

/** Decrypt an e2e:v1 body. Non-e2e strings pass through. */
export async function decryptE2eBody(
  stored: string,
  peerPublicJwk: E2ePublicJwk,
  threadId: string,
): Promise<string> {
  if (!isE2eEncryptedBody(stored)) return stored;
  const rest = stored.slice(E2E_BODY_PREFIX.length);
  const dot = rest.indexOf(".");
  if (dot <= 0) return "Encrypted Line";
  try {
    const iv = fromB64url(rest.slice(0, dot));
    const cipher = fromB64url(rest.slice(dot + 1));
    const key = await deriveThreadKey(peerPublicJwk, threadId);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      cipher as BufferSource,
    );
    return new TextDecoder().decode(plain);
  } catch {
    return "Encrypted Line";
  }
}

export async function publishE2ePublicKey(publicJwk: E2ePublicJwk): Promise<boolean> {
  const res = await fetch("/api/e2e/keys", {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicJwk }),
  });
  return res.ok;
}

export async function fetchPeerE2ePublicKey(
  userId: string,
): Promise<E2ePublicJwk | null> {
  const res = await fetch(`/api/e2e/keys?userId=${encodeURIComponent(userId)}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { publicJwk?: E2ePublicJwk };
  return data.publicJwk ?? null;
}

/** Boot E2E: ensure local identity and publish public key. */
export async function bootstrapE2eKeys(): Promise<E2ePublicJwk | null> {
  try {
    const pub = await ensureE2eIdentity();
    await publishE2ePublicKey(pub);
    return pub;
  } catch {
    return null;
  }
}
