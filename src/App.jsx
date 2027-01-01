import { useEffect, useState } from "react";
import {
  clearLocalState,
  clearSession,
  fetchEncryptedBundle,
  loadLocalState,
  saveLocalState,
  tryRestoreSession,
  verifyAndUnlock,
} from "./lib/crypto.js";
import { enrichState, mergePublishedUpdate } from "./lib/store.js";
import LoginGate from "./components/LoginGate.jsx";
import RegiaApp from "./components/RegiaApp.jsx";
import PwaControls from "./components/PwaControls.jsx";

export default function App() {
  const [bundle, setBundle] = useState(null);
  const [bootError, setBootError] = useState("");
  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState(null); // { aesKey, seedData, state }

  useEffect(() => {
    fetchEncryptedBundle()
      .then(async (b) => {
        setBundle(b);
        const restored = await tryRestoreSession(b);
        if (restored) {
          const current = await loadLocalState(restored.aesKey, restored.seedData);
          const merged = mergePublishedUpdate(current, restored.seedData);
          const state = enrichState(merged);
          if (current !== restored.seedData && merged !== current) {
            await saveLocalState(restored.aesKey, state);
          }
          setSession({
            aesKey: restored.aesKey,
            seedData: restored.seedData,
            state,
          });
        }
      })
      .catch(() => setBootError("Non riesco a caricare Regia. Controlla la connessione e riprova."))
      .finally(() => setChecking(false));
  }, []);

  async function handleUnlock(email, passphrase, remember) {
    if (!bundle) throw new Error("Pacchetto dati non pronto. Ricarica la pagina.");
    const { aesKey, seedData } = await verifyAndUnlock(bundle, email, passphrase, remember);
    const current = await loadLocalState(aesKey, seedData);
    const merged = mergePublishedUpdate(current, seedData);
    const state = enrichState(merged);
    if (current !== seedData && merged !== current) {
      await saveLocalState(aesKey, state);
    }
    setSession({ aesKey, seedData, state });
  }

  async function handleMutate(updater) {
    setSession((prev) => {
      if (!prev) return prev;
      const nextRaw = updater(prev.state);
      const nextState = enrichState(nextRaw);
      saveLocalState(prev.aesKey, nextState);
      return { ...prev, state: nextState };
    });
  }

  function handleLock() {
    clearSession();
    setSession(null);
  }

  async function handleResetToSeed() {
    if (!session) return;
    clearLocalState();
    setSession((prev) => (prev ? { ...prev, state: enrichState(prev.seedData) } : prev));
  }

  if (checking) {
    return (
      <main className="denied">
        <div className="login-card">
          <p className="eyebrow">Regia · Altra Vì</p>
          <p className="loading">Sto aprendo la regia…</p>
        </div>
      </main>
    );
  }

  if (bootError) {
    return (
      <main className="denied">
        <div className="login-card">
          <p className="eyebrow">Regia · Altra Vì</p>
          <h1>Connessione non riuscita</h1>
          <p className="banner-error">{bootError}</p>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <>
        <PwaControls />
        <LoginGate onUnlock={handleUnlock} />
      </>
    );
  }

  return (
    <>
      <PwaControls />
      <RegiaApp
      data={session.state}
      onMutate={handleMutate}
      onLock={handleLock}
      onResetToSeed={handleResetToSeed}
      />
    </>
  );
}
