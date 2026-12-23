const enc = new TextEncoder();
const dec = new TextDecoder();

const SESSION_KEY = "regia_altravi_session_v1";
const LOCAL_DATA_KEY = "regia_altravi_local_enc_v1";

function fromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function toB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function fetchEncryptedBundle() {
  const res = await fetch("./data.enc.json", { cache: "no-store" });
  if (!res.ok) throw new Error("Impossibile caricare il pacchetto cifrato.");
  return res.json();
}

export async function verifyAndUnlock(bundle, emailInput, passphrase, remember) {
  const email = String(emailInput || "").trim().toLowerCase();
  const pass = String(passphrase || "");
  if (!email || !pass) throw new Error("Inserisci email e codice di accesso.");

  const emailHashBuf = await crypto.subtle.digest(
    "SHA-256",
    enc.encode(bundle.emailSalt + ":" + email)
  );
  const computedHash = toB64(new Uint8Array(emailHashBuf));
  if (computedHash !== bundle.emailHash) {
    throw new Error("Email o codice di accesso non corretti.");
  }

  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(email + ":" + pass),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: fromB64(bundle.salt),
      iterations: bundle.iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );

  let seedData;
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(bundle.iv) },
      aesKey,
      fromB64(bundle.ciphertext)
    );
    seedData = JSON.parse(dec.decode(plainBuf));
  } catch {
    throw new Error("Email o codice di accesso non corretti.");
  }

  if (remember) {
    try {
      const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", aesKey));
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ k: toB64(rawKey), eh: bundle.emailHash })
      );
    } catch {
      // ignore storage quota errors
    }
  } else {
    localStorage.removeItem(SESSION_KEY);
  }

  return { aesKey, seedData };
}

export async function tryRestoreSession(bundle) {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.k || parsed.eh !== bundle.emailHash) return null;

    const aesKey = await crypto.subtle.importKey(
      "raw",
      fromB64(parsed.k),
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );

    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(bundle.iv) },
      aesKey,
      fromB64(bundle.ciphertext)
    );
    const seedData = JSON.parse(dec.decode(plainBuf));
    return { aesKey, seedData };
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export async function loadLocalState(aesKey, fallbackSeed) {
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (!raw) return fallbackSeed;
    const parsed = JSON.parse(raw);
    if (!parsed?.iv || !parsed?.ct) return fallbackSeed;
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(parsed.iv) },
      aesKey,
      fromB64(parsed.ct)
    );
    const saved = JSON.parse(dec.decode(plainBuf));
    if (!saved || !Array.isArray(saved.rinnovi)) return fallbackSeed;
    return saved;
  } catch {
    return fallbackSeed;
  }
}

export async function saveLocalState(aesKey, state) {
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ctBuf = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      aesKey,
      enc.encode(JSON.stringify(state))
    );
    localStorage.setItem(
      LOCAL_DATA_KEY,
      JSON.stringify({ iv: toB64(iv), ct: toB64(new Uint8Array(ctBuf)) })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearLocalState() {
  localStorage.removeItem(LOCAL_DATA_KEY);
}
