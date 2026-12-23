import InstallBanner from "./InstallBanner.jsx";
import { useState } from "react";

export default function LoginGate({ onUnlock }) {
  const [email, setEmail] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onUnlock(email, passphrase, remember);
    } catch (err) {
      setError(err?.message || "Email o codice di accesso non corretti.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="denied">
      <div className="login-card">
        <InstallBanner />
        <div className="login-brand">
          <img src="./icons/icon-192.png?v=3" alt="Regia" className="login-icon" />
          <div>
            <p className="eyebrow">Altra Vì · Pi.Gi Service</p>
            <h1 className="login-title">Regia</h1>
          </div>
        </div>

        <p className="muted login-sub">
          Accesso riservato. Inserisci la tua email e il codice di accesso per aprire la regia del gruppo.
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="field">
            <span>Email autorizzata</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              inputMode="email"
              placeholder="nome@esempio.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Codice di accesso</span>
            <div className="pass-row">
              <input
                type={showPass ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="Inserisci il codice riservato"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-ghost pass-toggle"
                onClick={() => setShowPass((v) => !v)}
              >
                {showPass ? "Nascondi" : "Mostra"}
              </button>
            </div>
          </label>

          <label className="remember-row">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            <span>Resta connessa su questo dispositivo</span>
          </label>

          {error ? <p className="banner-error login-error">{error}</p> : null}

          <button type="submit" className="btn btn-gold login-submit" disabled={loading}>
            {loading ? "Verifica in corso…" : "Entra in Regia"}
          </button>
        </form>

        <footer className="footer login-footer">
          Pi.Gi Service · Altra Vì · <span className="whitespace-nowrap">P.IVA 05770260288</span>
        </footer>
      </div>
    </main>
  );
}
