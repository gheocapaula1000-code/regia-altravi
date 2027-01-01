import InstallBanner from "./InstallBanner.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { downloadBackupJson, makeId } from "../lib/store.js";
import AltraviView, { CreditiAltravi, PubblicitaAltravi } from "./AltraviView.jsx";

const NAV = [
  { id: "oggi", label: "Oggi", short: "Oggi" },
  { id: "rinnovi", label: "Rinnovi", short: "Rinnovi" },
  { id: "siti", label: "Siti e App", short: "Siti" },
  { id: "blog", label: "Blog e Social", short: "Blog" },
  { id: "crediti", label: "Crediti", short: "Crediti" },
];

const DECISIONI = [
  { id: "tieni", label: "Tieni" },
  { id: "valuta", label: "Valuta" },
  { id: "disdici", label: "Disdici" },
];

function euro(value) {
  if (value == null) return "Da verificare";
  return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);
}

function crediti(value) {
  return new Intl.NumberFormat("it-IT").format(value);
}

function costoLabel(item) {
  if (item.costo == null) return "Da verificare";
  const base = euro(item.costo);
  if (item.periodo === "mensile") return `${base} al mese`;
  if (item.periodo === "annuale") return `${base} all’anno`;
  return base;
}

function dataIt(value) {
  if (!value) return "Da verificare";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(year, month - 1, day),
  );
}

function giorniA(value) {
  if (!value) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [year, month, day] = value.split("-").map(Number);
  const target = new Date(year, month - 1, day);
  return Math.round((target - today) / 86400000);
}

function pillClass(decisione) {
  if (decisione === "tieni" || decisione === "attivo") return "pill pill-ok";
  if (decisione === "disdici" || decisione === "bloccato") return "pill pill-stop";
  return "pill pill-wait";
}

function prioritaClass(priorita) {
  if (priorita === "alta") return "pill pill-stop";
  if (priorita === "bassa") return "pill pill-ok";
  return "pill pill-wait";
}

function primoRinnovoDaDecidere(items) {
  const pending = items.filter((item) => !item.decisione || item.decisione === "valuta");
  const dated = pending.filter((item) => item.scadenza).sort((a, b) => a.scadenza.localeCompare(b.scadenza));
  return dated[0] || pending[0] || null;
}

function labelDecisione(value) {
  return DECISIONI.find((item) => item.id === value)?.label || value;
}

let activeMutate = null;

async function api(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const now = new Date().toISOString();

  if (!activeMutate) return null;

  if (path === "/api/rinnovi" && method === "POST") {
    const item = {
      id: makeId("rinnovo"),
      nome: String(body.nome || "").trim(),
      categoria: body.categoria || "Dominio",
      provider: String(body.provider || "").trim() || "Da verificare",
      scadenza: body.scadenza || null,
      costo: body.costo == null || body.costo === "" ? null : Number(body.costo),
      periodo: body.periodo || null,
      decisione: body.decisione || "valuta",
      note: String(body.note || "").trim(),
      updatedAt: now,
    };
    await activeMutate((prev) => ({ ...prev, rinnovi: [...prev.rinnovi, item] }));
    return item;
  }

  if (path.startsWith("/api/rinnovi/")) {
    const id = path.slice("/api/rinnovi/".length);
    if (method === "PATCH") {
      await activeMutate((prev) => ({
        ...prev,
        rinnovi: prev.rinnovi.map((r) =>
          r.id === id
            ? {
                ...r,
                ...body,
                costo: body.costo === undefined ? r.costo : body.costo == null || body.costo === "" ? null : Number(body.costo),
                updatedAt: now,
              }
            : r
        ),
      }));
      return { ok: true };
    }
    if (method === "DELETE") {
      await activeMutate((prev) => ({
        ...prev,
        rinnovi: prev.rinnovi.filter((r) => r.id !== id),
      }));
      return null;
    }
  }

  if (path === "/api/decisioni" && method === "POST") {
    const item = {
      id: makeId("dec"),
      titolo: String(body.titolo || "").trim(),
      priorita: body.priorita || "media",
      fatto: false,
      ordine: 99,
      updatedAt: now,
    };
    await activeMutate((prev) => ({ ...prev, decisioni: [...prev.decisioni, item] }));
    return item;
  }

  if (path.startsWith("/api/decisioni/")) {
    const id = path.slice("/api/decisioni/".length);
    if (method === "PATCH") {
      await activeMutate((prev) => ({
        ...prev,
        decisioni: prev.decisioni.map((d) => (d.id === id ? { ...d, ...body, updatedAt: now } : d)),
      }));
      return { ok: true };
    }
    if (method === "DELETE") {
      await activeMutate((prev) => ({
        ...prev,
        decisioni: prev.decisioni.filter((d) => d.id !== id),
      }));
      return null;
    }
  }

  if (path.startsWith("/api/progetti/") && method === "PATCH") {
    const id = path.slice("/api/progetti/".length);
    await activeMutate((prev) => ({
      ...prev,
      progetti: prev.progetti.map((p) => (p.id === id ? { ...p, ...body, updatedAt: now } : p)),
    }));
    return { ok: true };
  }

  if (path === "/api/reel" && method === "POST") {
    const item = {
      id: makeId("reel"),
      titolo: String(body.titolo || "").trim(),
      stato: body.stato || "in_coda",
      note: String(body.note || "").trim(),
      ordine: 99,
      updatedAt: now,
    };
    await activeMutate((prev) => ({ ...prev, reel: [...prev.reel, item] }));
    return item;
  }

  if (path.startsWith("/api/reel/")) {
    const id = path.slice("/api/reel/".length);
    if (method === "PATCH") {
      await activeMutate((prev) => ({
        ...prev,
        reel: prev.reel.map((r) => (r.id === id ? { ...r, ...body, updatedAt: now } : r)),
      }));
      return { ok: true };
    }
    if (method === "DELETE") {
      await activeMutate((prev) => ({
        ...prev,
        reel: prev.reel.filter((r) => r.id !== id),
      }));
      return null;
    }
  }

  if (path === "/api/impostazioni" && method === "PATCH") {
    await activeMutate((prev) => ({
      ...prev,
      impostazioni: { ...prev.impostazioni, ...body },
    }));
    return { ok: true };
  }

  return null;
}

export default function RegiaApp({ data, onMutate, onLock, onResetToSeed }) {
  const [section, setSection] = useState("oggi");
  const [rinnovoForm, setRinnovoForm] = useState(null);
  const [toast, setToast] = useState("");

  activeMutate = onMutate;

  async function reload() {
    // State updates immediately via onMutate
  }

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const oggi = useMemo(() => (data ? buildOggi(data) : null), [data]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [section]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <nav>
          {NAV.map((item) => (
            <button key={item.id} className={section === item.id ? "nav-btn active" : "nav-btn"} onClick={() => setSection(item.id)}>
              {item.label}
            </button>
          ))}
          {data?.aggiornamentoAltravi ? (
            <button type="button" className={section === "altravi" ? "nav-btn active" : "nav-btn"} onClick={() => setSection("altravi")}>
              Altravì
            </button>
          ) : null}
        </nav>
        <div className="sidebar-footer">
          <button type="button" className="btn btn-ghost lock-btn" onClick={onLock}>
            Blocca Regia
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Brand />
          <div className="topbar-right">
            <p className="topbar-note">Tutto il gruppo, in un posto solo.</p>
            <button type="button" className="btn btn-ghost lock-btn-mobile" onClick={onLock}>
              Blocca
            </button>
          </div>
        </header>

        <InstallBanner />

        {data && section === "oggi" ? (
          <OggiView data={data} oggi={oggi} onReload={reload} onToast={setToast} onGo={setSection} />
        ) : null}
        {data && section === "altravi" ? <AltraviView info={data.aggiornamentoAltravi} onBack={() => setSection("oggi")} /> : null}
        {data && section === "rinnovi" ? (
          <RinnoviView
            data={data}
            onReload={reload}
            onToast={setToast}
            form={rinnovoForm}
            setForm={setRinnovoForm}
          />
        ) : null}
        {data && section === "siti" ? <SitiView data={data} onReload={reload} onToast={setToast} /> : null}
        {data && section === "blog" ? <BlogView data={data} onReload={reload} onToast={setToast} /> : null}
        {data && section === "crediti" ? (
          <CreditiView
            data={data}
            onReload={reload}
            onToast={setToast}
            onMutate={onMutate}
            onResetToSeed={onResetToSeed}
          />
        ) : null}

        <footer className="footer">
          Regia 1.1 · Pi.Gi Service · Altra Vì · <span className="whitespace-nowrap">P.IVA 05770260288</span>
        </footer>
      </div>

      <nav className="bottom-nav">
        {NAV.map((item) => (
          <button key={item.id} className={section === item.id ? "nav-btn active" : "nav-btn"} onClick={() => setSection(item.id)}>
            {item.short}
          </button>
        ))}
      </nav>

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <img className="brand-mark" src="./icons/icon-192.png?v=3" alt="" width="42" height="42" />
      <span>
        <strong>Regia</strong>
        <small>Altra Vì</small>
      </span>
    </div>
  );
}

function NextStep({ title, text, action, onAction }) {
  return (
    <section className="next">
      <p className="eyebrow">Prossimo passo</p>
      <h2>{title}</h2>
      <p>{text}</p>
      {action ? (
        <button className="btn btn-gold" onClick={onAction}>
          {action}
        </button>
      ) : null}
    </section>
  );
}

function buildOggi(data) {
  const urgenti = data.rinnovi
    .filter((item) => {
      const days = giorniA(item.scadenza);
      return days != null && days <= 30;
    })
    .sort((a, b) => a.scadenza.localeCompare(b.scadenza));
  const aperte = data.decisioni.filter((item) => !item.fatto);
  const attivi = data.progetti.filter((item) => item.stato === "attivo").length;
  return { urgenti, aperte, attivi };
}

function OggiView({ data, oggi, onReload, onToast, onGo }) {
  const primo = primoRinnovoDaDecidere(data.rinnovi);
  const primaDecisione = oggi.aperte[0];
  return (
    <div className="stack">
      <NextStep
        title={primo ? `Decidi ${primo.nome}` : primaDecisione ? "Chiudi una decisione aperta" : "La regia è in ordine"}
        text={
          primo ? (
            <>
              {primo.nome} scade il <span className="nowrap">{dataIt(primo.scadenza)}</span>. Segna Tieni, Valuta o Disdici.
            </>
          ) : primaDecisione ? (
            primaDecisione.titolo
          ) : (
            "Non ci sono rinnovi urgenti né decisioni aperte."
          )
        }
        action={primo ? "Apri i rinnovi" : "Vedi le decisioni"}
        onAction={() => {
          if (primo) onGo("rinnovi");
          else document.getElementById("decisioni")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      {data.aggiornamentoAltravi ? (
        <section className="card altravi-card" id="altravi-riepilogo">
          <div className="renew-head">
            <h2>Altravì · {data.aggiornamentoAltravi.data}</h2>
            <span className="pill pill-ok">{data.aggiornamentoAltravi.versione}</span>
          </div>
          <p><strong>Obiettivo principale:</strong> {data.aggiornamentoAltravi.obiettivo}</p>
          <p>{data.aggiornamentoAltravi.confronto}</p>
          {(data.aggiornamentoAltravi.riepilogo || []).map((t) => <p key={t}>{t}</p>)}
          <div><button type="button" className="btn btn-navy" onClick={() => onGo("altravi")}>Vedi tutti i dettagli di Altravì</button></div>
        </section>
      ) : null}

      <div className="cards">
        <article className="card stat">
          <p>App e servizi attivi</p>
          <strong>{oggi.attivi}</strong>
        </article>
        <article className="card stat">
          <p>Rinnovi entro 30 giorni</p>
          <strong>{oggi.urgenti.length}</strong>
        </article>
        <article className="card stat">
          <p>Risparmio se disdici</p>
          <strong className="nowrap">{euro(data.riepilogoRinnovi.disdici)}</strong>
          <small>Solo costi noti</small>
        </article>
        <article className="card stat">
          <p>Decisioni in attesa</p>
          <strong>{oggi.aperte.length}</strong>
        </article>
        <article className="card stat stat-wide">
          <p>Crediti ElevenLabs residui</p>
          <strong className="nowrap">
            {crediti(data.crediti.elevenResidui)} / {crediti(data.crediti.elevenMensili)}
          </strong>
        </article>
      </div>

      <section className="card">
        <h2>Prossimi rinnovi urgenti</h2>
        {oggi.urgenti.length === 0 ? <p>Nessun rinnovo con data nei prossimi 30 giorni.</p> : null}
        <div className="stack">
          {oggi.urgenti.map((item) => (
            <RinnovoCompatto key={item.id} item={item} onReload={onReload} onToast={onToast} />
          ))}
        </div>
      </section>

      <GuidaSquadra squadra={data.squadra} />

      <DecisioniBox data={data} onReload={onReload} onToast={onToast} />
    </div>
  );
}

function GuidaSquadra({ squadra }) {
  const members = Array.isArray(squadra) ? squadra : [];
  if (members.length === 0) return null;
  return (
    <section className="card squad-card" id="guida-squadra">
      <p className="eyebrow">Solo per Paula · Squadra CAPO</p>
      <h2>Guida riservata — La tua squadra</h2>
      <p className="squad-intro">
        I 5 collaboratori lavorano in parallelo e riferiscono solo a CAPO: zero spese e zero pubblicazioni senza il tuo ok.
      </p>
      <div className="squad-list">
        {members.map((bot) => (
          <article key={bot.id} className="squad-item">
            <div className="squad-head">
              <h3>{bot.nome}</h3>
              <span className={bot.stato === "attivo" ? "pill pill-ok" : "pill pill-wait"}>
                {bot.stato === "attivo" ? "Attivo" : "In attesa di scelta"}
              </span>
            </div>
            <p className="squad-role">{bot.ruolo}</p>
            <dl className="squad-meta">
              <div>
                <dt>Fatto il 23/12</dt>
                <dd>{bot.completato}</dd>
              </div>
              <div>
                <dt>In corso in parallelo</dt>
                <dd>{bot.inCorso}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}


function RinnovoCompatto({ item, onReload, onToast }) {
  return (
    <article className="renew-mini">
      <div>
        <strong>{item.nome}</strong>
        <p>
          <span className="nowrap">{dataIt(item.scadenza)}</span>
          {" · "}
          <span className="nowrap">{costoLabel(item)}</span>
        </p>
      </div>
      <DecisionButtons item={item} onReload={onReload} onToast={onToast} />
    </article>
  );
}

function DecisionButtons({ item, onReload, onToast }) {
  async function setDecision(decisione) {
    await api(`/api/rinnovi/${item.id}`, { method: "PATCH", body: JSON.stringify({ decisione }) });
    await onReload();
    onToast(`${item.nome}: ${labelDecisione(decisione)}`);
  }
  return (
    <div className="segment" role="group" aria-label={`Decisione per ${item.nome}`}>
      {DECISIONI.map((choice) => (
        <button
          key={choice.id}
          className={item.decisione === choice.id ? `seg active ${choice.id}` : "seg"}
          onClick={() => setDecision(choice.id).catch(() => onToast("Non sono riuscita a salvare."))}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

function DecisioniBox({ data, onReload, onToast }) {
  const [titolo, setTitolo] = useState("");
  const [editing, setEditing] = useState(null);

  async function add(event) {
    event.preventDefault();
    if (!titolo.trim()) return;
    await api("/api/decisioni", { method: "POST", body: JSON.stringify({ titolo, priorita: "media" }) });
    setTitolo("");
    await onReload();
    onToast("Decisione aggiunta");
  }

  return (
    <section className="card" id="decisioni">
      <h2>Decisioni in attesa di Paula</h2>
      <div className="stack">
        {data.decisioni.map((item) => (
          <article key={item.id} className={item.fatto ? "todo done" : "todo"}>
            <label>
              <input
                type="checkbox"
                checked={item.fatto}
                onChange={async () => {
                  await api(`/api/decisioni/${item.id}`, { method: "PATCH", body: JSON.stringify({ fatto: !item.fatto }) });
                  await onReload();
                }}
              />
              <span>
                {editing === item.id ? (
                  <input
                    className="inline-edit"
                    defaultValue={item.titolo}
                    onBlur={async (event) => {
                      await api(`/api/decisioni/${item.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ titolo: event.target.value }),
                      });
                      setEditing(null);
                      await onReload();
                    }}
                  />
                ) : (
                  item.titolo
                )}
              </span>
            </label>
            <div className="todo-meta">
              <span className={prioritaClass(item.priorita)}>Priorità {item.priorita}</span>
              <button className="text-btn" onClick={() => setEditing(item.id)}>
                Modifica
              </button>
              <button
                className="text-btn"
                onClick={async () => {
                  await api(`/api/decisioni/${item.id}`, { method: "DELETE" });
                  await onReload();
                  onToast("Decisione eliminata");
                }}
              >
                Elimina
              </button>
            </div>
          </article>
        ))}
      </div>
      <form className="add-row" onSubmit={(event) => add(event).catch(() => onToast("Non sono riuscita a salvare."))}>
        <input value={titolo} onChange={(event) => setTitolo(event.target.value)} placeholder="Aggiungi una cosa da decidere" />
        <button className="btn btn-navy" type="submit">
          Aggiungi
        </button>
      </form>
    </section>
  );
}

function RinnoviView({ data, onReload, onToast, form, setForm }) {
  const [categoria, setCategoria] = useState("Tutti");
  const [decisione, setDecisione] = useState("Tutti");
  const [query, setQuery] = useState("");

  const filtered = data.rinnovi.filter((item) => {
    if (categoria !== "Tutti" && item.categoria !== categoria) return false;
    if (decisione !== "Tutti" && item.decisione !== decisione.toLowerCase()) return false;
    if (query && !`${item.nome} ${item.provider} ${item.note}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  const dated = filtered.filter((item) => item.scadenza).sort((a, b) => a.scadenza.localeCompare(b.scadenza));
  const unknown = filtered.filter((item) => !item.scadenza);
  const first = primoRinnovoDaDecidere(filtered);

  return (
    <div className="stack">
      <NextStep
        title={first ? `Parti da ${first.nome}` : filtered.length ? "Nessun rinnovo da decidere" : "Aggiungi il primo rinnovo"}
        text={
          first
            ? first.scadenza
              ? (
                <>
                  Scade il <span className="nowrap">{dataIt(first.scadenza)}</span>. Conferma se tenerlo, valutarlo o disdirlo.
                </>
              )
              : "La data è ancora da verificare. Aprilo e completa scadenza e costo quando li hai."
            : filtered.length
              ? "I rinnovi visualizzati sono già su Tieni o Disdici."
              : "Quando hai una scadenza nuova, aggiungila qui."
        }
        action="+ Aggiungi rinnovo"
        onAction={() => setForm(emptyRinnovo())}
      />

      <div className="summary-bar">
        <div>
          <span>Totale annuo su Tieni</span>
          <strong className="nowrap">{euro(data.riepilogoRinnovi.tieni)}</strong>
        </div>
        <div>
          <span>Totale annuo su Valuta</span>
          <strong className="nowrap">{euro(data.riepilogoRinnovi.valuta)}</strong>
        </div>
        <div>
          <span>Risparmio annuo su Disdici</span>
          <strong className="nowrap">{euro(data.riepilogoRinnovi.disdici)}</strong>
        </div>
      </div>
      <p className="hint">I totali usano solo i costi noti. I costi mensili sono moltiplicati per 12. Quello che manca resta fuori dal conto.</p>

      <div className="filters">
        <FilterRow label="Categoria" value={categoria} options={["Tutti", "Dominio", "Hosting", "Abbonamento"]} onChange={setCategoria} />
        <FilterRow label="Decisione" value={decisione} options={["Tutti", "Tieni", "Valuta", "Disdici"]} onChange={setDecisione} />
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cerca un rinnovo" />
      </div>

      <button className="btn btn-gold btn-wide" onClick={() => setForm(emptyRinnovo())}>
        + Aggiungi rinnovo
      </button>

      <RinnovoGroup title="Scadenze note" items={dated} onReload={onReload} onToast={onToast} onEdit={setForm} />
      <RinnovoGroup title="Da verificare" items={unknown} onReload={onReload} onToast={onToast} onEdit={setForm} />

      {form ? <RinnovoModal form={form} setForm={setForm} onReload={onReload} onToast={onToast} /> : null}
    </div>
  );
}

function emptyRinnovo() {
  return { nome: "", categoria: "Dominio", provider: "Netsons", scadenza: "", costo: "", periodo: "annuale", decisione: "valuta", note: "" };
}

function FilterRow({ label, value, options, onChange }) {
  return (
    <div className="filter-row">
      <span>{label}</span>
      <div className="chips">
        {options.map((option) => (
          <button key={option} className={value === option ? "chip active" : "chip"} onClick={() => onChange(option)}>
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function RinnovoGroup({ title, items, onReload, onToast, onEdit }) {
  if (items.length === 0) return null;
  return (
    <section className="stack">
      <h2 className="group-title">{title}</h2>
      {items.map((item) => (
        <article key={item.id} className="card renew">
          <div className="renew-head">
            <div>
              <h3>{item.nome}</h3>
              <p>
                {item.categoria} · {item.provider || "Provider da verificare"}
              </p>
            </div>
            <span className={pillClass(item.decisione)}>{labelDecisione(item.decisione)}</span>
          </div>
          <dl className="meta">
            <div>
              <dt>Scadenza</dt>
              <dd>{item.scadenza ? <span className="nowrap">{dataIt(item.scadenza)}</span> : <span className="pill pill-wait">Da verificare</span>}</dd>
            </div>
            <div>
              <dt>Costo</dt>
              <dd>
                {item.costo == null ? <span className="pill pill-wait">Da verificare</span> : <span className="nowrap">{costoLabel(item)}</span>}
              </dd>
            </div>
          </dl>
          {item.note ? <p className="note">{item.note}</p> : null}
          <DecisionButtons item={item} onReload={onReload} onToast={onToast} />
          <div className="row-actions">
            <button className="btn btn-ghost" onClick={() => onEdit(item)}>
              Modifica
            </button>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                if (!confirm(`Eliminare ${item.nome}?`)) return;
                await api(`/api/rinnovi/${item.id}`, { method: "DELETE" });
                await onReload();
                onToast("Rinnovo eliminato");
              }}
            >
              Elimina
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

function RinnovoModal({ form, setForm, onReload, onToast }) {
  const [draft, setDraft] = useState({
    ...form,
    scadenza: form.scadenza || "",
    costo: form.costo == null ? "" : String(form.costo),
    periodo: form.periodo || "",
  });

  async function save(event) {
    event.preventDefault();
    const payload = {
      nome: draft.nome,
      categoria: draft.categoria,
      provider: draft.provider,
      scadenza: draft.scadenza || null,
      costo: draft.costo === "" ? null : draft.costo,
      periodo: draft.periodo || null,
      decisione: draft.decisione,
      note: draft.note,
    };
    if (draft.id) await api(`/api/rinnovi/${draft.id}`, { method: "PATCH", body: JSON.stringify(payload) });
    else await api("/api/rinnovi", { method: "POST", body: JSON.stringify(payload) });
    setForm(null);
    await onReload();
    onToast("Rinnovo salvato");
  }

  return (
    <div className="modal-back" onClick={() => setForm(null)}>
      <form className="modal" onClick={(event) => event.stopPropagation()} onSubmit={(event) => save(event).catch(() => onToast("Controlla i dati e riprova."))}>
        <h2>{draft.id ? "Modifica rinnovo" : "Nuovo rinnovo"}</h2>
        <label>
          Nome
          <input value={draft.nome} onChange={(event) => setDraft({ ...draft, nome: event.target.value })} required />
        </label>
        <label>
          Categoria
          <select value={draft.categoria} onChange={(event) => setDraft({ ...draft, categoria: event.target.value })}>
            <option>Dominio</option>
            <option>Hosting</option>
            <option>Abbonamento</option>
          </select>
        </label>
        <label>
          Provider
          <input value={draft.provider} onChange={(event) => setDraft({ ...draft, provider: event.target.value })} />
        </label>
        <label>
          Scadenza
          <input type="date" lang="it-IT" value={draft.scadenza} onChange={(event) => setDraft({ ...draft, scadenza: event.target.value })} />
        </label>
        <label>
          Costo
          <input inputMode="decimal" value={draft.costo} onChange={(event) => setDraft({ ...draft, costo: event.target.value })} placeholder="Lascia vuoto se da verificare" />
        </label>
        <label>
          Periodo
          <select value={draft.periodo} onChange={(event) => setDraft({ ...draft, periodo: event.target.value })}>
            <option value="">Da verificare</option>
            <option value="annuale">Annuale</option>
            <option value="mensile">Mensile</option>
          </select>
        </label>
        <label>
          Decisione
          <select value={draft.decisione} onChange={(event) => setDraft({ ...draft, decisione: event.target.value })}>
            <option value="tieni">Tieni</option>
            <option value="valuta">Valuta</option>
            <option value="disdici">Disdici</option>
          </select>
        </label>
        <label>
          Note
          <textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} rows={3} />
        </label>
        <div className="row-actions">
          <button className="btn btn-gold" type="submit">
            Salva
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setForm(null)}>
            Annulla
          </button>
        </div>
      </form>
    </div>
  );
}

function SitiView({ data, onReload, onToast }) {
  const [filtro, setFiltro] = useState("Tutti");
  const blocked = data.progetti.find((item) => item.stato === "bloccato");
  const items = data.progetti.filter((item) => {
    if (filtro === "Tutti") return true;
    if (filtro === "Bloccato") return item.stato === "bloccato";
    return item.badge === filtro;
  });
  const filtri = ["Tutti", "Pubblicato reel 23/12", "Priorità alta", "Catalogo", "Bloccato"];

  return (
    <div className="stack">
      <NextStep
        title={blocked ? `Sblocca ${blocked.nome}` : "Scegli la prossima app da spingere"}
        text={blocked ? blocked.blockerNote || "C’è un blocco da togliere prima di promuovere." : "Le quattro app del 23/12 hanno già il reel. Scegli la prossima priorità alta."}
        action={blocked ? "Apri DirittiOk" : "Vedi le priorità"}
        onAction={() => {
          setFiltro(blocked ? "Bloccato" : "Priorità alta");
          document.getElementById("lista-siti")?.scrollIntoView({ behavior: "smooth" });
        }}
      />
      <FilterRow
        label="Filtro"
        value={filtro}
        options={filtri}
        onChange={setFiltro}
      />
      <div className="stack" id="lista-siti">
        {items.map((item) => (
          <ProgettoCard key={item.id} item={item} onReload={onReload} onToast={onToast} />
        ))}
      </div>
    </div>
  );
}

function ProgettoCard({ item, onReload, onToast }) {
  const [note, setNote] = useState(item.note);
  return (
    <article className="card">
      <div className="renew-head">
        <div>
          <h3>{item.nome}</h3>
          <a href={item.url} target="_blank" rel="noreferrer">
            {item.url.replace(/^https:\/\//, "")}
          </a>
        </div>
        <span className={pillClass(item.stato)}>{item.badge || item.stato}</span>
      </div>
      <p className="note">{item.pricing}</p>
      {item.mergeNote ? <p className="note">{item.mergeNote}</p> : null}
      {item.blockerNote ? <p className="blocker">{item.blockerNote}</p> : null}
      <label className="field">
        Note
        <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} />
      </label>
      <div className="row-actions">
        <button
          className="btn btn-navy"
          onClick={async () => {
            await api(`/api/progetti/${item.id}`, { method: "PATCH", body: JSON.stringify({ note }) });
            await onReload();
            onToast("Note salvate");
          }}
        >
          Salva note
        </button>
        <button
          className="btn btn-ghost"
          onClick={async () => {
            const stato = item.stato === "attivo" ? "in_attesa" : item.stato === "in_attesa" ? "bloccato" : "attivo";
            await api(`/api/progetti/${item.id}`, { method: "PATCH", body: JSON.stringify({ stato }) });
            await onReload();
            onToast("Stato aggiornato");
          }}
        >
          Cambia stato
        </button>
      </div>
    </article>
  );
}

function BlogView({ data, onReload, onToast }) {
  const [titolo, setTitolo] = useState("");
  const nextReel = data.reel.find((item) => item.stato === "in_coda");
  return (
    <div className="stack">
      <NextStep
        title={nextReel ? `Prepara il reel ${nextReel.titolo}` : "Scegli il prossimo reel"}
        text={
          nextReel
            ? nextReel.note || "Il reel è in coda. Controlla testo e voce prima di pubblicarlo."
            : "I 4 reel del 23/12 sono pubblicati. Scegli le prossime app e aggiungile in coda."
        }
        action="Vai alla coda reel"
        onAction={() => document.getElementById("coda-reel")?.scrollIntoView({ behavior: "smooth" })}
      />

      <section className="card">
        <p className="eyebrow">Blog</p>
        <h2>blog.altravi.com</h2>
        <p>Stato: {data.impostazioni.blog_stato || "Online"}</p>
        <ul className="facts">
          <li>{data.impostazioni.blog_sezioni || "3"} sezioni</li>
          <li>{data.impostazioni.blog_guide || "13"} guide pubblicate</li>
          <li>{data.impostazioni.blog_calcolatori || "3"} calcolatori interattivi</li>
          <li>{data.impostazioni.blog_sitemap}</li>
          <li>
            {(data.impostazioni.blog_social_programmati || "").includes("26/12/2026") ? (
              <>
                18 post social programmati dal <span className="nowrap">20 al 26/12/2026</span>.
              </>
            ) : (
              data.impostazioni.blog_social_programmati
            )}
          </li>
        </ul>
        <a className="btn btn-navy" href="https://blog.altravi.com/servizio-blog/" target="_blank" rel="noreferrer">
          Apri il servizio blog
        </a>
      </section>

      <PubblicitaAltravi info={data.aggiornamentoAltravi} />

      <section className="card">
        <p className="eyebrow">Social · Zernio</p>
        <h2>4 canali collegati</h2>
        <p>{data.impostazioni.social_canali}</p>
        <ul className="facts">
          {data.reel
            .filter((item) => item.stato === "pubblicato")
            .map((item) => (
              <li key={item.id}>
                {item.titolo}: {item.note}
              </li>
            ))}
        </ul>
      </section>

      <section className="card" id="coda-reel">
        <h2>Coda dei prossimi reel</h2>
        <div className="stack">
          {data.reel
            .filter((item) => item.stato !== "pubblicato")
            .map((item) => (
              <article key={item.id} className="todo">
                <strong>{item.titolo}</strong>
                <p>{item.note || "In coda"}</p>
                <div className="row-actions">
                  <button
                    className="btn btn-ghost"
                    onClick={async () => {
                      await api(`/api/reel/${item.id}`, { method: "PATCH", body: JSON.stringify({ stato: "pubblicato" }) });
                      await onReload();
                    }}
                  >
                    Segna pubblicato
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={async () => {
                      await api(`/api/reel/${item.id}`, { method: "DELETE" });
                      await onReload();
                    }}
                  >
                    Elimina
                  </button>
                </div>
              </article>
            ))}
        </div>
        <form
          className="add-row"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!titolo.trim()) return;
            await api("/api/reel", { method: "POST", body: JSON.stringify({ titolo, stato: "in_coda" }) });
            setTitolo("");
            await onReload();
            onToast("Reel aggiunto in coda");
          }}
        >
          <input value={titolo} onChange={(event) => setTitolo(event.target.value)} placeholder="Nome del prossimo reel" />
          <button className="btn btn-navy" type="submit">
            Aggiungi
          </button>
        </form>
      </section>
    </div>
  );
}

function CreditiView({ data, onReload, onToast, onMutate, onResetToSeed }) {
  const fileRef = useRef(null);
  const [notes, setNotes] = useState({
    crediti_note: data.impostazioni.crediti_note || "",
    heygen_note: data.impostazioni.heygen_note || "",
    lovable_note: data.impostazioni.lovable_note || "",
  });

  return (
    <div className="stack">
      <CreditiAltravi info={data.aggiornamentoAltravi} />
      <NextStep
        title="Controlla i crediti ElevenLabs"
        text={
          <>
            Restano <span className="nowrap">{crediti(data.crediti.elevenResidui)}</span> crediti su{" "}
            <span className="nowrap">{crediti(data.crediti.elevenMensili)}</span>. Il reset è intorno al{" "}
            <span className="nowrap">{dataIt(data.crediti.elevenReset)}</span>.
          </>
        }
        action="Scarica il backup"
        onAction={() => {
          downloadBackupJson(data);
          onToast("Backup JSON scaricato");
        }}
      />

      <section className="card">
        <h2>ElevenLabs Creator</h2>
        <p className="big-number">
          {crediti(data.crediti.elevenUsati)} usati / {crediti(data.crediti.elevenMensili)} mensili
        </p>
        <p>
          Residui: <strong>{crediti(data.crediti.elevenResidui)}</strong>
        </p>
        <p>Overage: {crediti(data.crediti.elevenOverage)}</p>
        <p>
          Reset: <span className="nowrap">{dataIt(data.crediti.elevenReset)}</span>
        </p>
      </section>

      <section className="card">
        <h2>Grok Ultra</h2>
        <p className="big-number">{data.crediti.grokPercent ?? 16.5}% settimanale usato</p>
        <p>
          Reset: <span className="nowrap">{data.crediti.grokReset || "25/12/2026 ore 04:10 CET"}</span> · On-demand residui:{" "}
          <strong className="nowrap">{data.crediti.grokOnDemand ?? 0} $</strong>
        </p>
      </section>

      <section className="card">
        <h2>Lovable Pro 1</h2>
        <p className="big-number">{String(data.crediti.lovableCiclo ?? 41.82).replace(".", ",")} crediti (ciclo 15–23/12)</p>
        <p>
          Build: <strong>{String(data.crediti.lovableBuild ?? 10.3).replace(".", ",")}</strong> · Run:{" "}
          <strong>{String(data.crediti.lovableRun ?? 31.52).replace(".", ",")}</strong> · Dal 01/12:{" "}
          <strong>{String(data.crediti.lovableMese ?? 112.17).replace(".", ",")}</strong>
        </p>
        <p>Regola: 0 € prima di tutto. I crediti si usano solo se servono davvero per pubblicare.</p>
      </section>

      <section className="card">
        <h2>HeyGen Free</h2>
        <p className="big-number">
          {data.crediti.heygenStandardResidui ?? 2}/{data.crediti.heygenStandardTotali ?? 3} video standard residui
        </p>
        <p>
          0 € ricorrente · Reset quote: <span className="nowrap">{dataIt(data.crediti.heygenReset || "2027-01-01")}</span>
        </p>
      </section>

      <section className="card">
        <h2>Zernio &amp; Stripe</h2>
        <p>
          <strong>Zernio:</strong> {data.crediti.zernioCanali ?? 4} canali connessi (FB, IG, LI, TT) · Nov 2026:{" "}
          <span className="nowrap">{crediti(data.crediti.zernioNovUnita ?? 1840)} unità</span> (7,81 $)
        </p>
        <p>
          <strong>Stripe Pigiservice:</strong> saldo disponibile{" "}
          <strong className="nowrap">{euro(data.crediti.stripeSaldo ?? 0.13)}</strong> · 0 € fisso
        </p>
      </section>

      <section className="card">
        <h2>Note rapide</h2>
        {[
          ["crediti_note", "ElevenLabs"],
          ["heygen_note", "HeyGen"],
          ["lovable_note", "Lovable"],
        ].map(([key, label]) => (
          <label key={key} className="field">
            {label}
            <textarea value={notes[key]} onChange={(event) => setNotes({ ...notes, [key]: event.target.value })} rows={3} />
          </label>
        ))}
        <div className="row-actions">
          <button
            className="btn btn-navy"
            onClick={async () => {
              await api("/api/impostazioni", { method: "PATCH", body: JSON.stringify(notes) });
              await onReload();
              onToast("Note salvate");
            }}
          >
            Salva note
          </button>
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => {
              downloadBackupJson(data);
              onToast("Backup JSON scaricato");
            }}
          >
            Esporta backup JSON
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileRef.current?.click()}
          >
            Importa backup JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                const parsed = JSON.parse(await file.text());
                if (!Array.isArray(parsed.rinnovi) || !Array.isArray(parsed.progetti)) {
                  onToast("File backup non valido");
                  return;
                }
                await onMutate((prev) => ({
                  ...prev,
                  rinnovi: parsed.rinnovi,
                  progetti: parsed.progetti,
                  decisioni: parsed.decisioni || prev.decisioni,
                  reel: parsed.reel || prev.reel,
                  squadra: parsed.squadra || prev.squadra,
                  impostazioni: parsed.impostazioni || prev.impostazioni,
                  crediti: parsed.crediti || prev.crediti,
                  ...(prev.aggiornamentoAltravi ? {
                    aggiornamentoAltravi: prev.aggiornamentoAltravi,
                    progetti: [
                      ...parsed.progetti,
                      ...(parsed.aggiornamentoAltravi?.id !== prev.aggiornamentoAltravi.id &&
                        prev.aggiornamentoAltravi.aggiunte?.progetto &&
                        !parsed.progetti.some((p) => p.id === prev.aggiornamentoAltravi.aggiunte.progetto.id)
                        ? [prev.aggiornamentoAltravi.aggiunte.progetto] : []),
                    ],
                    decisioni: [
                      ...(parsed.decisioni || prev.decisioni),
                      ...(parsed.decisioni && parsed.aggiornamentoAltravi?.id !== prev.aggiornamentoAltravi.id
                        ? (prev.aggiornamentoAltravi.aggiunte?.decisioni || []).filter((d) => !parsed.decisioni.some((x) => x.id === d.id))
                        : []),
                    ],
                  } : {}),
                }));
                onToast("Backup importato");
              } catch {
                onToast("Impossibile leggere il file JSON");
              } finally {
                event.target.value = "";
              }
            }}
          />
        </div>
      </section>
    </div>
  );
}
