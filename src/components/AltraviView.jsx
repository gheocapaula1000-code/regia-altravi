export function CreditiAltravi({ info }) {
  if (!info) return null;
  return (
    <section className="card altravi-card" id="crediti-altravi">
      <h2>Crediti Lovable per Altravì · {info.data}</h2>
      <ul>{info.crediti.map((t) => <li key={t}>{t}</li>)}</ul>
    </section>
  );
}

export function PubblicitaAltravi({ info }) {
  if (!info) return null;
  return (
    <section className="card altravi-card">
      <h2>Pubblicità di Altravì</h2>
      <p>{info.pubblicita}</p>
      <div><span className="pill pill-wait">{info.pubblicitaStato}</span></div>
    </section>
  );
}

function Piano({ p }) {
  return (
    <article className="altravi-plan">
      <div className="renew-head">
        <h3>{p.nome}</h3>
        <strong>{p.prezzo} al mese</strong>
      </div>
      <p><strong>Limiti proposti {p.periodo}:</strong> {p.punti} punti · {p.voce} minuti di voce · {p.immagini} disegni</p>
      <dl className="altravi-numbers">
        <div><dt>Costo massimo al mese</dt><dd>{p.costoMax}</dd></div>
        <div><dt>Costo normale al mese</dt><dd>{p.costoTipico}</dd></div>
        <div><dt>Resta con uso massimo</dt><dd>{p.restaMax}</dd></div>
        <div><dt>Resta con uso normale</dt><dd>{p.restaTipico}</dd></div>
      </dl>
    </article>
  );
}

export default function AltraviView({ info, onBack }) {
  if (!info) return null;
  return (
    <div className="stack" id="altravi-dettagli">
      <section className="card altravi-card">
        <div><button type="button" className="btn btn-ghost" onClick={onBack}>← Torna a Oggi</button></div>
        <p className="eyebrow">Aggiornato al {info.data}</p>
        <h1>Altravì</h1>
        <a href={info.url} target="_blank" rel="noreferrer">{info.url.split("//")[1]}</a>
        <div><span className="pill pill-ok">{info.versione}</span></div>
      </section>
      <section className="next altravi-card">
        <h2>Obiettivo principale</h2>
        <p>{info.obiettivo}</p>
        <p>{info.confronto}</p>
      </section>
      <section className="card altravi-card">
        <h2>Cosa c'è già online</h2>
        <ul>{info.funziona.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <section className="card altravi-card">
        <h2>Cosa resta da sistemare</h2>
        <ul>{info.daSistemare.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <section className="card altravi-card">
        <h2>Piani e guadagni</h2>
        <div><span className="pill pill-wait">{info.pianiStato}</span></div>
        <p>{info.pianoIntro}</p>
        {info.piani.map((p) => <Piano key={p.nome} p={p} />)}
        <ul>{info.pianiNote.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <CreditiAltravi info={info} />
      <PubblicitaAltravi info={info} />
    </div>
  );
}
