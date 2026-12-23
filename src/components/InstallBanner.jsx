import { useEffect, useState } from "react";

const SESSION_KEY = "regia-install-dismissed";

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export default function InstallBanner() {
  const [prompt, setPrompt] = useState(() => window.__deferredInstallPrompt || null);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(SESSION_KEY) === "1");
  const [installed, setInstalled] = useState(isStandalone);
  const [busy, setBusy] = useState(false);
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (ua.includes("Macintosh") && "ontouchend" in document);

  useEffect(() => {
    const onReady = () => setPrompt(window.__deferredInstallPrompt || null);
    const onPrompt = (e) => { e.preventDefault(); window.__deferredInstallPrompt = e; setPrompt(e); };
    const onInstalled = () => { window.__deferredInstallPrompt = null; setPrompt(null); setInstalled(true); };
    window.addEventListener("regia-install-ready", onReady);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("regia-install-ready", onReady);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;
  const canPrompt = Boolean(prompt);
  if (!canPrompt && !isIos) return null;

  const dismiss = () => { sessionStorage.setItem(SESSION_KEY, "1"); setHidden(true); };
  const reopen = () => { sessionStorage.removeItem(SESSION_KEY); setHidden(false); };

  if (hidden) {
    return (
      <button type="button" className="install-reopen" onClick={reopen}>
        <img src="./icons/icon-192.png?v=3" alt="" width="20" height="20" /> Installa Regia
      </button>
    );
  }

  async function install() {
    if (!prompt) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice.catch(() => null);
      window.__deferredInstallPrompt = null;
      setPrompt(null);
      if (choice && choice.outcome === "accepted") setInstalled(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="install install-banner" role="region" aria-label="Installa Regia">
      <img src="./icons/icon-192.png?v=3" alt="" className="install-icon" width="52" height="52" />
      <div className="install-body">
        <p className="install-title">Installa Regia sul telefono</p>
        {canPrompt ? (
          <p className="install-text">Si apre come un’app, dalla schermata Home, in un tocco.</p>
        ) : (
          <p className="install-text">Su iPhone: tocca <strong>Condividi</strong> in basso, poi «<strong>Aggiungi alla schermata Home</strong>».</p>
        )}
        <div className="install-actions">
          {canPrompt ? (
            <button type="button" className="btn btn-gold" onClick={install} disabled={busy}>Installa</button>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={dismiss}>{canPrompt ? "Non ora" : "Ho capito"}</button>
        </div>
      </div>
    </div>
  );
}
