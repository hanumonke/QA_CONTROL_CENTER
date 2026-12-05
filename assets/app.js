const $ = (sel, el = document) => el.querySelector(sel);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

const RUN_KEY = "promo70-qa-run-v1";

function epicColor(code) {
  return (state.data?.meta?.epic_colors || {})[code] || "#7f7f7f";
}
function epicOfCode(code) {
  const m = String(code || "").match(/(?:^|[-_])(SE|GC|SC|AF|TH|PL)(?:[-_]|$)/);
  return m ? m[1] : null;
}
function epicChip(code) {
  if (!code || code === "—") return "";
  return String(code).split(/,\s*/).filter(Boolean).map((c) =>
    `<span class="epic" style="--epic:${epicColor(c)}">${esc(c)}</span>`).join(" ");
}
function dotFor(code) {
  const e = epicOfCode(code);
  return e ? `<span class="dot" style="--epic:${epicColor(e)}"></span>` : "";
}
function runStatusMap() {
  const map = {};
  for (const r of loadRuns()) if (!map[r.caso]) map[r.caso] = r;
  return map;
}
const state = { data: null, index: {}, edges: { out: {}, in: {} }, ficha: null };

init();

async function init() {
  try {
    const res = await fetch("data/matriz.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
  } catch (err) {
    $("#meta").textContent = `No se pudo cargar la matriz: ${err.message}`;
    return;
  }
  renderMeta();
  renderFilters();
  renderCasos();
  renderErrores();
  buildCodeIndex();
  renderRuns();
  wireTabs();
  wireFilters();
  wireTraz();
  wireDialog();
  wireRuns();
}

function renderMeta() {
  const d = state.data, c = d.meta.counts;
  $("#meta").textContent =
    `${d.meta.matriz} · ${c.casos} casos · ${c.relaciones} relaciones · generado ${d.meta.generated.replace("T", " ")}`;
}

function fillSelect(el, values, label = "Todos") {
  el.innerHTML = `<option value="">${label}</option>` +
    values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
}

function distinct(key) {
  return [...new Set(state.data.casos.map((c) => c[key]).filter(Boolean))].sort();
}

function renderFilters() {
  fillSelect($("#f-nivel"), distinct("nivel"));
  fillSelect($("#f-componente"), distinct("componente"));
  fillSelect($("#f-prioridad"), distinct("prioridad"));
  fillSelect($("#f-modalidad"), distinct("modalidad"));
  fillSelect($("#f-estado"), distinct("estado"));
  $("#f-epica").innerHTML = '<option value="">Todas</option>' + state.data.epicas
    .map((e) => `<option value="${esc(e.codigo)}">${esc(e.codigo)} · ${esc(e.epica)}</option>`).join("");
  $("#casos-list").innerHTML = state.data.casos
    .map((c) => `<option value="${esc(c.id)}">${esc(c.titulo)}</option>`).join("");

  const counts = { UT: 0, IT: 0, UI: 0, NF: 0 }, mod = {};
  for (const c of state.data.casos) {
    counts[c.nivel] = (counts[c.nivel] || 0) + 1;
    mod[c.modalidad] = (mod[c.modalidad] || 0) + 1;
  }
  const legend = state.data.epicas
    .map((e) => `<span class="epic" style="--epic:${esc(e.color || epicColor(e.codigo))}" title="${esc(e.epica)}">${esc(e.codigo)}</span>`)
    .join("");
  $("#stats").innerHTML = [
    `<span class="badge"><b>${state.data.casos.length}</b> casos</span>`,
    ...Object.entries(counts).map(([k, v]) => `<span class="badge">${esc(k)} <b>${v}</b></span>`),
    ...Object.entries(mod).map(([k, v]) => `<span class="badge">${esc(k)} <b>${v}</b></span>`),
    `<span class="badge"><b>${state.data.relaciones.length}</b> relaciones</span>`,
    `<span class="legend-sep">Épicas</span>`,
    legend,
  ].join("");
}

function wireFilters() {
  const map = { "f-nivel": "nivel", "f-componente": "componente", "f-prioridad": "prioridad", "f-modalidad": "modalidad", "f-estado": "estado", "f-epica": "epica" };
  $("#f-q").addEventListener("input", renderCasos);
  for (const [id, key] of Object.entries(map)) {
    $("#" + id).addEventListener("change", () => renderCasos());
  }
  $("#f-corrida").addEventListener("change", renderCasos);
  $("#f-clear").addEventListener("click", () => {
    $("#f-q").value = "";
    for (const id of Object.keys(map)) $("#" + id).value = "";
    $("#f-corrida").value = "";
    renderCasos();
  });
}

function filteredCasos() {
  const q = $("#f-q").value.trim().toLowerCase();
  const f = {
    nivel: $("#f-nivel").value, componente: $("#f-componente").value,
    prioridad: $("#f-prioridad").value, modalidad: $("#f-modalidad").value,
    estado: $("#f-estado").value, epica: $("#f-epica").value,
  };
  const rc = $("#f-corrida").value;
  const stMap = rc ? runStatusMap() : null;
  return state.data.casos.filter((c) => {
    for (const [k, v] of Object.entries(f)) if (v && c[k] !== v) return false;
    if (rc) {
      const st = stMap[c.id];
      if (rc === "none" ? st : (!st || st.resultado !== rc)) return false;
    }
    if (q) {
      const hay = `${c.id} ${c.titulo} ${c.pasos} ${c.resultado} ${c.historias} ${c.componente}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderCasos() {
  const rows = filteredCasos();
  const stMap = runStatusMap();
  $("#casos-count").textContent = `${rows.length} de ${state.data.casos.length} casos · pulsa / para buscar`;
  $("#casos-body").innerHTML = rows.map((c) => {
    const st = stMap[c.id];
    const corrida = st
      ? `<span class="pill run-${esc(st.resultado.toLowerCase())}" title="${esc(st.run_id)} · ${esc(st.fecha)}">${esc(st.resultado)}</span>`
      : '<span class="muted">—</span>';
    return `
    <tr data-id="${esc(c.id)}" title="Abrir ficha">
      <td><b>${esc(c.id)}</b></td>
      <td><span class="pill nivel-${esc(c.nivel)}">${esc(c.nivel)}</span></td>
      <td>${epicChip(c.epica)}</td>
      <td class="title">${esc(c.titulo)}</td>
      <td>${esc(c.componente)}</td>
      <td>${esc(c.prioridad)}</td>
      <td>${esc(c.modalidad)}</td>
      <td>${esc(c.estado)}</td>
      <td>${corrida}</td>
      <td>${esc(c.historias)}</td>
    </tr>`;
  }).join("");
  $("#casos-body").onclick = (e) => {
    const tr = e.target.closest("tr");
    if (tr) openFicha(tr.dataset.id);
  };
}

function openFicha(id) {
  const c = state.data.casos.find((x) => x.id === id);
  if (!c) return;
  state.ficha = c;
  $("#ficha-title").textContent = `${c.id} · ${c.titulo}`;
  $("#ficha-badges").innerHTML = [
    epicChip(c.epica), `Nivel ${c.nivel}`, c.componente, c.modalidad,
    `Prioridad ${c.prioridad}`, `Estado ${c.estado}`,
    c.historias ? `Historia ${c.historias}` : "",
  ].filter(Boolean).map((b) => b.startsWith("<span") ? b : `<span>${esc(b)}</span>`).join(" ");

  const fields = [
    ["Precondiciones", c.precondiciones], ["Resultado esperado", c.resultado],
    ["Historia(s)", c.historias], ["Historia(s) sin alta", c.historias_sin_alta],
    ["Épica", c.epica], ["Caso de uso", c.cu], ["RF", c.rf], ["RNF", c.rnf], ["RN", c.rn],
    ["Origen relación", c.origen_relacion], ["Responsable", c.responsable],
    ["Tipo de ejecución", c.tipo_ejecucion], ["Fuente", c.fuente], ["Motivo", c.motivo],
  ].filter(([, v]) => v && v !== "—");
  $("#ficha-fields").innerHTML = fields
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${k === "Épica" ? epicChip(v) : esc(v)}</dd>`).join("");
  const pasos = String(c.pasos || "").replace(/\s+/g, " ").trim();
  const partes = pasos.split(/(?=\b\d+[.)]\s)/).map((x) => x.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);
  $("#ficha-pasos").innerHTML = partes.length > 1
    ? `<ol class="steps">${partes.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`
    : esc(c.pasos || "—");

  $("#ficha-diagram").innerHTML = '<p class="muted">Generando diagrama…</p>';
  renderDiagram(c, $("#ficha-diagram"));
  $("#ficha").showModal();
}

function wireDialog() {
  $("#ficha-docx").addEventListener("click", exportFicha);
  $("#ficha-run").addEventListener("click", () => {
    const id = state.ficha?.id;
    $("#ficha").close();
    if (id) prefillRun(id);
  });
  $("#ficha-traz").addEventListener("click", () => {
    const id = state.ficha?.id;
    $("#ficha").close();
    switchTab("traz");
    $("#traz-code").value = id || "";
    if (id) showTraz(id);
  });
}

let mermaidReady = null;
async function getMermaid() {
  if (!mermaidReady) {
    mermaidReady = import("https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs")
      .then((m) => {
        m.default.initialize({ startOnLoad: false, theme: "neutral", flowchart: { htmlLabels: true, curve: "basis" } });
        return m.default;
      });
  }
  return mermaidReady;
}

function pasosToMermaid(caso) {
  const raw = (caso.pasos || "").trim();
  if (!raw || /no especificado/i.test(raw)) return null;
  const flat = raw.replace(/\s+/g, " ");
  let parts = flat.split(/(?=\b\d+[.)]\s)/).map((s) => s.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);
  if (parts.length < 2) parts = raw.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const clip = (s) => s.replace(/["`<>|#{}]/g, "").replace(/\s+/g, " ").slice(0, 120);
  const lines = ["flowchart TD", '  S(["Inicio"])'];
  let prev = "S";
  parts.forEach((p, i) => {
    const id = `P${i + 1}`;
    lines.push(`  ${id}["${clip(p)}"]`, `  ${prev} --> ${id}`);
    prev = id;
  });
  const res = (caso.resultado || "").trim();
  if (res && !/no especificado/i.test(res)) {
    lines.push(`  R["${clip(res)}"]`, `  ${prev} --> R`, '  R --> F(["Fin"])');
  } else {
    lines.push(`  ${prev} --> F(["Fin"])`);
  }
  return lines.join("\n");
}

async function renderDiagram(caso, el) {
  const code = pasosToMermaid(caso);
  if (!code) {
    el.innerHTML = '<p class="muted">La fuente no trae pasos para este caso; no hay diagrama que generar.</p>';
    return;
  }
  try {
    const mermaid = await getMermaid();
    const { svg } = await mermaid.render(`dgm-${Date.now()}`, code);
    el.innerHTML = svg;
  } catch (err) {
    el.innerHTML = `<p class="muted">No se pudo renderizar el diagrama (${esc(err.message)}).</p><pre class="pre">${esc(code)}</pre>`;
  }
}

function buildCodeIndex() {
  const d = state.data, index = {};
  const put = (code, tipo, rec) => { if (code && code !== "—") index[code] = { tipo, rec }; };
  d.epicas.forEach((e) => put(e.codigo, "Épica", e));
  d.historias.forEach((h) => put(h.id, "Historia", h));
  d.criterios.forEach((c) => put(c.id, "Criterio", c));
  d.rf.forEach((r) => put(r.codigo, "RF", r));
  d.rnf.forEach((r) => put(r.codigo, "RNF", r));
  d.rn.forEach((r) => put(r.codigo, "RN", r));
  d.cu.forEach((c) => put(c.codigo, "CU", c));
  d.casos.forEach((c) => put(c.id, "Prueba", c));
  d.errores.forEach((e) => { put(e.codigo, "Error", e); put(e.codigo_original, "Error", e); });
  state.index = index;

  const out = {}, inc = {};
  for (const r of d.relaciones) {
    (out[r.origen] ||= []).push(r);
    (inc[r.destino] ||= []).push(r);
  }
  state.edges = { out, inc };

  $("#codes-list").innerHTML = Object.keys(index).sort()
    .map((c) => `<option value="${esc(c)}">${esc(index[c].tipo)}</option>`).join("");
}

function wireTraz() {
  const go = () => showTraz($("#traz-code").value);
  $("#traz-go").addEventListener("click", go);
  $("#traz-code").addEventListener("change", go);
  $("#traz-code").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  $("#traz-out").addEventListener("click", (e) => {
    const b = e.target.closest("[data-code]");
    if (!b) return;
    $("#traz-code").value = b.dataset.code;
    showTraz(b.dataset.code);
  });
}

function entityTitle(ent) {
  const r = ent.rec;
  const main = r.titulo || r.enunciado || r.requisito || r.regla || r.caso || r.significado || r.criterio || "";
  return `${r.id || r.codigo || ""} · ${main}`;
}

const FIELD_LABELS = {
  prioridad: "Prioridad", componentes: "Componentes", ia: "Usa IA", proceso: "Proceso",
  rf: "RF", rnf: "RNF", rn: "RN", cobertura: "Cobertura", estado: "Estado",
  atributo: "Atributo", iso: "ISO/IEC 25010", area: "Área", tipo: "Tipo",
  colision: "Colisión con", usa: "Dónde se usa", estado_mensaje: "Estado del mensaje",
  mensaje: "Mensaje propuesto", nota: "Nota", atiende: "Atiende",
  gestion: "Gestión", origen_tipo: "Origen", fuente: "Fuente",
};
const HIDDEN_FIELDS = new Set(["n_ac", "ut", "it", "ui", "nf", "total", "n_historias", "n_pruebas", "historias", "pruebas", "id", "codigo", "codigo_original", "pasos", "precondiciones", "narrativa", "enunciado", "criterio", "regla", "requisito", "caso", "significado", "titulo", "epica", "problema"]);

function showTraz(raw) {
  const code = String(raw || "").trim();
  if (!code) return;
  const ent = state.index[code];
  const out = state.edges.out[code] || [];
  const inc = state.edges.inc[code] || [];
  const box = $("#traz-out");
  if (!ent && !out.length && !inc.length) {
    box.innerHTML = `<p class="muted">«${esc(code)}» no existe en la matriz.</p>`;
    return;
  }
  const tipo = ent ? ent.tipo : "Código";
  const rec = ent ? ent.rec : {};
  const detail = Object.entries(rec)
    .filter(([k, v]) => !HIDDEN_FIELDS.has(k) && v !== "" && v !== "—" && v !== null)
    .map(([k, v]) => `<dt>${esc(FIELD_LABELS[k] || k)}</dt><dd>${esc(v)}</dd>`).join("");

  const rowOut = (r) => `<tr>
    <td>${esc(r.relacion)}</td><td>${esc(r.destino_tipo)}</td>
    <td><button class="link" data-code="${esc(r.destino)}">${dotFor(r.destino)}${esc(r.destino)}</button></td>
    <td class="muted">${esc(r.origen_relacion)}</td></tr>`;
  const rowIn = (r) => `<tr>
    <td>${esc(r.origen_tipo)}</td>
    <td><button class="link" data-code="${esc(r.origen)}">${dotFor(r.origen)}${esc(r.origen)}</button></td>
    <td>${esc(r.relacion)}</td><td class="muted">${esc(r.origen_relacion)}</td></tr>`;

  box.innerHTML = `
    <div class="badges"><span>${esc(tipo)}</span>${epicChip(rec.epica)}</div>
    <h2>${esc(ent ? entityTitle(ent) : code)}</h2>
    ${detail ? `<dl class="entity">${detail}</dl>` : ""}
    <h3>Se relaciona con (${out.length})</h3>
    ${out.length ? `<div class="table-wrap"><table><thead><tr><th>Relación</th><th>Tipo</th><th>Destino</th><th>Origen</th></tr></thead><tbody>${out.map(rowOut).join("")}</tbody></table></div>` : '<p class="muted">Sin relaciones salientes.</p>'}
    <h3>Llegan desde (${inc.length})</h3>
    ${inc.length ? `<div class="table-wrap"><table><thead><tr><th>Tipo</th><th>Origen</th><th>Relación</th><th>Origen</th></tr></thead><tbody>${inc.map(rowIn).join("")}</tbody></table></div>` : '<p class="muted">Sin relaciones entrantes.</p>'}`;
}

function renderErrores() {
  const q = ($("#err-q").value || "").trim().toLowerCase();
  const rows = state.data.errores.filter((e) => !q ||
    `${e.codigo} ${e.codigo_original} ${e.significado} ${e.mensaje} ${e.usa}`.toLowerCase().includes(q));
  $("#err-count").textContent = `${rows.length} de ${state.data.errores.length}`;
  $("#err-body").innerHTML = rows.map((e) => `
    <tr>
      <td><b>${esc(e.codigo)}</b>${e.codigo_original && e.codigo_original !== "—" ? `<br><small class="muted">${esc(e.codigo_original)}</small>` : ""}</td>
      <td>${esc(e.significado)}</td>
      <td>${esc(e.area)}</td>
      <td class="title">${esc(e.mensaje)}</td>
      <td>${esc(e.estado_mensaje)}</td>
      <td>${esc(e.usa)}</td>
    </tr>`).join("");
}

function switchTab(name) {
  document.querySelectorAll(".tab").forEach((b) => {
    b.setAttribute("aria-current", b.dataset.tab === name ? "page" : "false");
  });
  document.querySelectorAll("main > section").forEach((s) => {
    s.hidden = s.id !== `tab-${name}`;
  });
}

function wireTabs() {
  document.querySelectorAll(".tab").forEach((b) => {
    b.addEventListener("click", () => switchTab(b.dataset.tab));
  });
  $("#err-q").addEventListener("input", renderErrores);
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(tag) && !$("#ficha").open) {
      e.preventDefault();
      switchTab("casos");
      $("#f-q").focus();
    }
  });
}

function today() { return new Date().toISOString().slice(0, 10); }

function prefillRun(casoId) {
  switchTab("corrida");
  $("#run-caso").value = casoId;
  if (!$("#run-fecha").value) $("#run-fecha").value = today();
  if (!$("#run-id").value) $("#run-id").value = `R-${today().replaceAll("-", "")}-01`;
  $("#run-caso").focus();
}

function loadRuns() {
  try { return JSON.parse(localStorage.getItem(RUN_KEY)) || []; } catch { return []; }
}
function saveRuns(runs) { localStorage.setItem(RUN_KEY, JSON.stringify(runs)); }

function renderRuns() {
  const runs = loadRuns();
  const ok = runs.filter((r) => r.resultado === "OK").length;
  const fail = runs.filter((r) => r.resultado === "FAIL").length;
  $("#run-stats").innerHTML = [
    `<span><b>${runs.length}</b> corridas</span>`,
    `<span>OK <b>${ok}</b></span>`,
    `<span>FAIL <b>${fail}</b></span>`,
  ].join("");
  $("#run-body").innerHTML = runs.length ? runs.map((r, i) => `
    <tr>
      <td>${esc(r.run_id)}</td><td>${esc(r.fecha)}</td><td><b>${esc(r.caso)}</b></td>
      <td>${esc(r.entorno)}</td><td>${esc(r.sha)}</td><td>${esc(r.cat)}</td>
      <td>${r.resultado === "FAIL" ? '<span class="pill" style="background:#fee4e2;color:#b42318">FAIL</span>' : '<span class="pill" style="background:#dcfae6;color:#067647">OK</span>'}</td>
      <td>${esc(r.defecto)}</td><td>${esc(r.evidencia)}</td>
      <td><button class="link" data-del="${i}">Eliminar</button></td>
    </tr>`).join("") : '<tr><td colspan="10" class="muted">Sin corridas registradas todavía.</td></tr>';
  $("#run-body").onclick = (e) => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    const runs2 = loadRuns();
    runs2.splice(Number(b.dataset.del), 1);
    saveRuns(runs2);
    renderRuns();
    renderCasos();
  };
}

function wireRuns() {
  $("#run-fecha").value = today();
  $("#run-id").value = `R-${today().replaceAll("-", "")}-01`;
  $("#run-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const entry = {
      run_id: $("#run-id").value.trim(), fecha: $("#run-fecha").value,
      caso: $("#run-caso").value.trim(), entorno: $("#run-entorno").value,
      sha: $("#run-sha").value.trim(), cat: $("#run-cat").value.trim(),
      resultado: $("#run-resultado").value, defecto: $("#run-defecto").value.trim(),
      evidencia: $("#run-evidencia").value.trim(), notas: $("#run-notas").value.trim(),
    };
    if (!entry.caso) return;
    if (!state.index[entry.caso]) {
      alert(`«${entry.caso}» no está en la matriz. Revisa el ID e inténtalo de nuevo.`);
      return;
    }
    const runs = loadRuns();
    runs.unshift(entry);
    saveRuns(runs);
    renderRuns();
    renderCasos();
    $("#run-defecto").value = "";
    $("#run-evidencia").value = "";
    $("#run-notas").value = "";
  });
  $("#run-json").addEventListener("click", () => {
    download(new Blob([JSON.stringify(loadRuns(), null, 2)], { type: "application/json" }), "registro_corrida.json");
  });
  $("#run-docx").addEventListener("click", exportRegistro);
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function docxLib() {
  if (!window.docx) throw new Error("La librería de Word todavía no cargó; espera un segundo y reintenta.");
  return window.docx;
}

function para(text, opts = {}) {
  const { Paragraph, TextRun } = docxLib();
  return new Paragraph({ ...opts.para, children: [new TextRun({ text: String(text ?? ""), ...opts.run })] });
}

function fieldTable(rows) {
  const { Table, TableRow, TableCell, Paragraph, TextRun, WidthType } = docxLib();
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(([k, v]) => new TableRow({
      children: [
        new TableCell({ width: { size: 26, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: k, bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(v || "—") })] })] }),
      ],
    })),
  });
}

async function exportFicha() {
  const c = state.ficha;
  if (!c) return;
  try {
    const { Document, Packer, HeadingLevel } = docxLib();
    const doc = new Document({
      sections: [{
        children: [
          para("Anexo QA · Ficha de caso de prueba", { run: { bold: true, size: 24 }, para: { heading: HeadingLevel.HEADING_1 } }),
          para(`${c.id} · ${c.titulo}`, { run: { bold: true, size: 26 } }),
          para(`Nivel ${c.nivel} · ${c.componente} · ${c.modalidad} · Prioridad ${c.prioridad} · ${c.estado}`, { run: { italics: true, color: "666666" } }),
          para(" "),
          fieldTable([
            ["Precondiciones", c.precondiciones], ["Resultado esperado", c.resultado],
            ["Historia(s)", c.historias], ["Épica", c.epica], ["CU", c.cu],
            ["RF", c.rf], ["RNF", c.rnf], ["RN", c.rn], ["Fuente", c.fuente],
          ]),
          para("Pasos y datos", { run: { bold: true }, para: { spacing: { before: 260, after: 120 } } }),
          ...String(c.pasos || "—").split(/\n+/).map((l, i) => para(`${i + 1}. ${l.replace(/^\s*\d+[.)]\s*/, "")}`)),
        ],
      }],
    });
    const blob = await Packer.toBlob(doc);
    download(blob, `${c.id}_ficha.docx`);
  } catch (err) {
    alert(err.message);
  }
}

async function exportRegistro() {
  const runs = loadRuns();
  if (!runs.length) { alert("No hay corridas registradas."); return; }
  try {
    const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, HeadingLevel, WidthType } = docxLib();
    const cols = [["run_id", "run_id"], ["fecha", "fecha"], ["caso", "caso"], ["entorno", "entorno"], ["sha", "sha"], ["cat", "CAT-S1"], ["resultado", "resultado"], ["defecto", "defecto"], ["evidencia", "evidencia"]];
    const header = new TableRow({
      children: cols.map(([, label]) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })] })),
    });
    const body = runs.map((r) => new TableRow({
      children: cols.map(([key]) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(r[key] ?? "") })] })] })),
    }));
    const doc = new Document({
      sections: [{
        children: [
          para("Registro de corrida · QA", { run: { bold: true, size: 24 }, para: { heading: HeadingLevel.HEADING_1 } }),
          para(`Generado ${new Date().toLocaleString("es-VE")} · ${runs.length} corridas`, { run: { italics: true, color: "666666" } }),
          para(" "),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [header, ...body] }),
        ],
      }],
    });
    const blob = await Packer.toBlob(doc);
    download(blob, "registro_corrida.docx");
  } catch (err) {
    alert(err.message);
  }
}
