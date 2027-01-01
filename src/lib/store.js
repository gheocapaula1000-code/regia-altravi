export function annualCost(item) {
  if (item.costo == null || item.costo === "") return null;
  const n = Number(item.costo);
  if (!Number.isFinite(n)) return null;
  if (item.periodo === "mensile") return Math.round(n * 12 * 100) / 100;
  return n;
}

export function summarizeRinnovi(items) {
  const totals = { tieni: 0, valuta: 0, disdici: 0 };
  const counted = { tieni: 0, valuta: 0, disdici: 0 };
  for (const item of items) {
    const annual = annualCost(item);
    if (annual == null) continue;
    if (totals[item.decisione] == null) continue;
    totals[item.decisione] += annual;
    counted[item.decisione] += 1;
  }
  return {
    tieni: Math.round(totals.tieni * 100) / 100,
    valuta: Math.round(totals.valuta * 100) / 100,
    disdici: Math.round(totals.disdici * 100) / 100,
    counted,
  };
}

export function enrichState(raw) {
  const rinnovi = [...(raw.rinnovi || [])].sort((a, b) => {
    if (a.scadenza && b.scadenza) return a.scadenza.localeCompare(b.scadenza);
    if (a.scadenza) return -1;
    if (b.scadenza) return 1;
    return a.nome.localeCompare(b.nome, "it");
  });
  const progetti = [...(raw.progetti || [])].sort((a, b) => (a.ordine ?? 999) - (b.ordine ?? 999) || a.nome.localeCompare(b.nome, "it"));
  const decisioni = [...(raw.decisioni || [])].sort((a, b) => Number(a.fatto) - Number(b.fatto) || (a.ordine ?? 999) - (b.ordine ?? 999));
  const reel = [...(raw.reel || [])].sort((a, b) => (a.ordine ?? 999) - (b.ordine ?? 999) || a.titolo.localeCompare(b.titolo, "it"));
  return {
    versione: raw.versione || new Date().toISOString(),
    rinnovi,
    progetti,
    decisioni,
    reel,
    squadra: Array.isArray(raw.squadra) ? raw.squadra : [],
    impostazioni: { ...(raw.impostazioni || {}) },
    crediti: { ...(raw.crediti || {}) },
    ...(raw.aggiornamentoAltravi ? { aggiornamentoAltravi: raw.aggiornamentoAltravi } : {}),
    ...(raw.aggiornamentoRinnovi ? { aggiornamentoRinnovi: raw.aggiornamentoRinnovi } : {}),
    riepilogoRinnovi: summarizeRinnovi(rinnovi),
  };
}

// Aggiunge le novità pubblicate senza cancellare le modifiche salvate sul dispositivo.
export function mergePublishedUpdate(saved, published) {
  const base = mergeAltraviUpdate(saved, published);
  const update = published?.aggiornamentoRinnovi;
  if (!update || !base || base.aggiornamentoRinnovi === update) return base;
  if (base.aggiornamentoRinnovi?.id === update.id) return base;
  return {
    ...base,
    versione: published.versione || base.versione,
    rinnovi: base.rinnovi.map((item) =>
      update.modifiche?.[item.id] ? { ...item, ...update.modifiche[item.id] } : item
    ),
    aggiornamentoRinnovi: update,
  };
}

function mergeAltraviUpdate(saved, published) {
  const info = published?.aggiornamentoAltravi;
  if (!info || !saved || saved.aggiornamentoAltravi?.id === info.id) return saved;
  const addMissing = (list, additions) => {
    const current = [...(list || [])];
    for (const item of additions) {
      if (!current.some((x) => x.id === item.id)) current.push(item);
    }
    return current;
  };
  return {
    ...saved,
    versione: published.versione || saved.versione,
    progetti: addMissing(saved.progetti, info.aggiunte?.progetto ? [info.aggiunte.progetto] : []),
    decisioni: addMissing(saved.decisioni, info.aggiunte?.decisioni || []),
    aggiornamentoAltravi: info,
  };
}

export function makeId(prefix) {
  return prefix + "-" + Math.random().toString(36).slice(2, 10);
}

export function downloadBackupJson(data) {
  const payload = {
    esportatoIl: new Date().toISOString(),
    rinnovi: data.rinnovi,
    progetti: data.progetti,
    decisioni: data.decisioni,
    reel: data.reel,
    impostazioni: data.impostazioni,
    crediti: data.crediti,
    ...(data.aggiornamentoAltravi ? { aggiornamentoAltravi: data.aggiornamentoAltravi } : {}),
    ...(data.aggiornamentoRinnovi ? { aggiornamentoRinnovi: data.aggiornamentoRinnovi } : {}),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "regia-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
