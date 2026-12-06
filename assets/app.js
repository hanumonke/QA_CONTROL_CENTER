const $ = (sel, el = document) => el.querySelector(sel);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

const RUN_KEY = "promo70-qa-run-v1";
const EDITS_KEY = "promo70-qa-edits-v1";
const LOG_KEY = "promo70-qa-changelog-v1";
const AUTHOR_KEY = "promo70-qa-author";
const THEME_KEY = "promo70-qa-theme";

const EDITABLE = [
  ["titulo", "Título", "text"],
  ["componente", "Componente/canal", "text"],
  ["prioridad", "Prioridad", "text"],
  ["modalidad", "Modalidad", "text"],
  ["tipo_ejecucion", "Tipo de ejecución", "text"],
  ["responsable", "Responsable y estado", "text"],
  ["estado", "Estado", "text"],
  ["precondiciones", "Precondiciones", "area"],
  ["pasos", "Pasos y datos", "area"],
  ["resultado", "Resultado esperado", "area"],
  ["historias", "Historia(s)", "text"],
  ["cu", "Caso de uso", "text"],
  ["rf", "RF", "text"],
  ["rnf", "RNF", "text"],
  ["rn", "RN", "text"],
  ["fuente", "Fuente", "text"],
  ["origen_relacion", "Origen relación", "text"],
];
const EDITABLE_LABEL = Object.fromEntries(EDITABLE.map(([k, label]) => [k, label]));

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
const state = { data: null, baseCasos: [], index: {}, edges: { out: {}, in: {} }, tests: [], testIndex: {}, ficha: null, editing: false };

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
  try {
    const res = await fetch("data/tests.json");
    if (res.ok) state.tests = (await res.json()).tests || [];
  } catch (err) {
    state.tests = [];
  }
  buildTestIndex();
  state.baseCasos = JSON.parse(JSON.stringify(state.data.casos));
  applyStoredEdits();
  renderMeta();
  renderFilters();
  renderCasos();
  renderTestFilters();
  renderTests();
  renderErrores();
  buildCodeIndex();
  renderRuns();
  renderChanges();
  wireTabs();
  wireFilters();
  wireTraz();
  wireDialog();
  wireRuns();
  wireChanges();
  wireTheme();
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
  $("#f-sprint").innerHTML = '<option value="">Todos</option>' +
    (state.data.meta.sprints || []).map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("") +
    '<option value="__none__">Sin sprint</option>';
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
  $("#f-sprint").addEventListener("change", renderCasos);
  $("#f-clear").addEventListener("click", () => {
    $("#f-q").value = "";
    for (const id of Object.keys(map)) $("#" + id).value = "";
    $("#f-corrida").value = "";
    $("#f-sprint").value = "";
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
  const sprint = $("#f-sprint").value;
  const stMap = rc ? runStatusMap() : null;
  return state.data.casos.filter((c) => {
    for (const [k, v] of Object.entries(f)) if (v && c[k] !== v) return false;
    if (sprint) {
      const sprints = c.sprints || [];
      if (sprint === "__none__" ? sprints.length : !sprints.includes(sprint)) return false;
    }
    if (rc) {
      const st = stMap[c.id];
      if (rc === "none" ? st : (!st || st.resultado !== rc)) return false;
    }
    if (q) {
      const hay = `${c.id} ${c.titulo} ${c.pasos} ${c.resultado} ${c.historias} ${c.componente} ${(c.sprints || []).join(" ")}`.toLowerCase();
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
      <td>${renderCaseId(c.id, testsForCase(c.id))}</td>
      <td><span class="pill nivel-${esc(c.nivel)}">${esc(c.nivel)}</span></td>
      <td>${epicChip(c.epica)}</td>
      <td>${c.sprints?.length ? `<span class="pill">${esc(c.sprints.join(", "))}</span>` : '<span class="muted">—</span>'}</td>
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
    if (e.target.closest("a, details, summary")) return;
    const tr = e.target.closest("tr");
    if (tr) openFicha(tr.dataset.id);
  };
}

function casoById(id) { return state.data.casos.find((x) => x.id === id); }

function buildTestIndex() {
  state.testIndex = {};
  for (const test of state.tests) {
    for (const caseId of test.case_ids || []) {
      (state.testIndex[caseId] ||= []).push(test);
    }
  }
}

function testsForCase(id) {
  return state.testIndex[id] || [];
}

function testAnchor(test) {
  const label = `<span class="test-file">${esc(test.file)}:${test.line}</span> · ${esc(test.title)}`;
  if (!test.url) {
    return `<span class="test-unpublished" title="Test local, aún sin publicar en GitHub">${label} · sin publicar</span>`;
  }
  return `<a href="${esc(test.url)}" target="_blank" rel="noopener">${label}</a>`;
}

function renderCaseId(id, tests) {
  const edited = hasEdits(id) ? ' <span class="pill run-edit" title="Campos editados">editado</span>' : "";
  if (!tests.length) return `<b>${esc(id)}</b>${edited}`;
  if (tests.length === 1) {
    const test = tests[0];
    if (test.url) {
      return `<a class="case-id-link" href="${esc(test.url)}" target="_blank" rel="noopener" title="${esc(test.file)}:${test.line}"><b>${esc(id)}</b></a>${edited}`;
    }
    return `<b>${esc(id)}</b> <span class="pill run-edit" title="Test local sin publicar">sin publicar</span>${edited}`;
  }
  const items = tests.map((test) => `<div>${testAnchor(test)}</div>`).join("");
  return `<details class="tests-pop"><summary><b>${esc(id)}</b> <span class="pill">${tests.length} tests</span></summary><div class="tests-pop-list">${items}</div></details>${edited}`;
}

function renderTestFilters() {
  fillSelect($("#tests-repo"), [...new Set(state.tests.map((t) => t.repo))].sort());
  fillSelect($("#tests-fw"), [...new Set(state.tests.map((t) => t.framework))].sort());
}

function renderTests() {
  const q = ($("#tests-q").value || "").toLowerCase();
  const repo = $("#tests-repo").value;
  const framework = $("#tests-fw").value;
  const status = $("#tests-estado").value;
  const rows = state.tests.filter((test) => {
    if (repo && test.repo !== repo) return false;
    if (framework && test.framework !== framework) return false;
    if (status === "traced" && !test.case_ids.length) return false;
    if (status === "untraced" && test.case_ids.length) return false;
    if (status === "unpublished" && test.published) return false;
    if (q) {
      const hay = `${test.case_ids.join(" ")} ${test.repo} ${test.framework} ${test.title} ${test.file}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const traced = state.tests.filter((t) => t.case_ids.length).length;
  const published = state.tests.filter((t) => t.published).length;
  $("#tests-count").textContent = `${rows.length} de ${state.tests.length} tests`;
  $("#tests-stats").innerHTML = [
    `<span class="badge"><b>${state.tests.length}</b> tests</span>`,
    `<span class="badge"><b>${traced}</b> con ID</span>`,
    `<span class="badge"><b>${state.tests.length - traced}</b> sin ID</span>`,
    `<span class="badge"><b>${published}</b> publicados</span>`,
  ].join("");
  $("#tests-body").innerHTML = rows.map((test) => {
    const ids = test.case_ids.length
      ? test.case_ids.map((id) => `<b>${esc(id)}</b>`).join(" ")
      : '<span class="muted">—</span>';
    const file = test.url
      ? `<a class="test-file" href="${esc(test.url)}" target="_blank" rel="noopener">${esc(test.file)}</a>`
      : `<span class="test-file test-unpublished">${esc(test.file)} · sin publicar</span>`;
    return `<tr>
      <td>${ids}</td>
      <td>${esc(test.repo)}</td>
      <td><span class="pill">${esc(test.framework)}</span></td>
      <td class="title">${esc(test.title)}</td>
      <td>${file}</td>
      <td>${test.line}</td>
      <td>${test.url ? '<span class="pill run-ok">publicado</span>' : '<span class="pill run-edit">sin publicar</span>'}</td>
    </tr>`;
  }).join("");
}

function openFicha(id) {
  if (!casoById(id)) return;
  state.ficha = id;
  state.editing = false;
  renderFicha();
  if (!$("#ficha").open) $("#ficha").showModal();
}

function renderFicha() {
  const c = casoById(state.ficha);
  if (!c) return;
  $("#ficha-title").textContent = `${c.id} · ${c.titulo}`;
  $("#ficha-badges").innerHTML = [
    epicChip(c.epica), `Nivel ${c.nivel}`, c.componente, c.modalidad,
    `Prioridad ${c.prioridad}`, `Estado ${c.estado}`,
    c.historias ? `Historia ${c.historias}` : "",
    hasEdits(c.id) ? "Editada" : "",
  ].filter(Boolean).map((b) => b.startsWith("<span") ? b : `<span>${esc(b)}</span>`).join(" ");

  const tests = testsForCase(c.id);
  $("#ficha-tests").innerHTML = tests.length
    ? `<h3>Tests que lo cubren</h3><ul class="test-list">${tests.map((test) => `<li>${testAnchor(test)}</li>`).join("")}</ul>`
    : '<p class="muted">Sin test localizado en el código.</p>';

  const editing = state.editing;
  $("#ficha-fields").hidden = editing;
  $("#ficha-pasos-title").hidden = editing;
  $("#ficha-pasos").hidden = editing;
  $("#ficha-edit").hidden = !editing;
  $("#ficha-edit-btn").hidden = editing;
  $("#ficha-save").hidden = !editing;
  $("#ficha-cancel").hidden = !editing;
  $("#ficha-reset").hidden = editing || !hasEdits(c.id);
  $("#ficha-docx").hidden = editing;
  $("#ficha-run").hidden = editing;
  $("#ficha-traz").hidden = editing;

  if (editing) {
    renderEditForm(c);
  } else {
    const fields = [
      ["Precondiciones", c.precondiciones], ["Resultado esperado", c.resultado],
      ["Historia(s)", c.historias], ["Historia(s) sin alta", c.historias_sin_alta],
      ["Sprint", (c.sprints || []).join(", ")], ["Épica", c.epica], ["Caso de uso", c.cu], ["RF", c.rf], ["RNF", c.rnf], ["RN", c.rn],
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
  }

  renderCaseChanges(c.id);
}

function renderEditForm(c) {
  $("#ficha-edit").innerHTML = EDITABLE.map(([key, label, kind]) => {
    const value = c[key] ?? "";
    const control = kind === "area"
      ? `<textarea data-field="${key}" rows="3">${esc(value)}</textarea>`
      : `<input data-field="${key}" value="${esc(value)}">`;
    return `<label class="${kind === "area" ? "wide" : ""}">${esc(label)}${control}</label>`;
  }).join("");
}

function saveCaseEdits() {
  const c = casoById(state.ficha);
  if (!c) return;
  const edits = loadEdits();
  const current = edits[c.id] || {};
  const changes = [];
  for (const [key] of EDITABLE) {
    const input = document.querySelector(`#ficha-edit [data-field="${key}"]`);
    if (!input) continue;
    const value = input.value.trim();
    if (value !== (c[key] ?? "")) changes.push({ key, before: c[key] ?? "", after: value });
  }
  if (!changes.length) { state.editing = false; renderFicha(); return; }
  const author = ($("#chg-author").value || "").trim() || "—";
  const ts = new Date().toISOString();
  for (const ch of changes) {
    current[ch.key] = ch.after;
    c[ch.key] = ch.after;
  }
  edits[c.id] = current;
  saveEdits(edits);
  appendLog(changes.map((ch) => ({
    ts, caso: c.id, campo: EDITABLE_LABEL[ch.key] || ch.key,
    antes: ch.before, despues: ch.after, autor: author,
  })));
  state.editing = false;
  renderFicha();
  renderCasos();
  renderChanges();
}

function resetCase() {
  const c = casoById(state.ficha);
  const base = state.baseCasos.find((x) => x.id === c?.id);
  if (!c || !base) return;
  const edits = loadEdits();
  const current = edits[c.id] || {};
  const author = ($("#chg-author").value || "").trim() || "—";
  const ts = new Date().toISOString();
  const changes = [];
  for (const [key] of EDITABLE) {
    if ((c[key] ?? "") !== (base[key] ?? "")) {
      changes.push({ ts, caso: c.id, campo: EDITABLE_LABEL[key] || key, antes: c[key] ?? "", despues: base[key] ?? "", autor: author });
      c[key] = base[key];
      delete current[key];
    }
  }
  if (Object.keys(current).length) edits[c.id] = current; else delete edits[c.id];
  saveEdits(edits);
  appendLog(changes);
  state.editing = false;
  renderFicha();
  renderCasos();
  renderChanges();
}

function renderCaseChanges(id) {
  const box = $("#ficha-changes");
  const rows = loadLog().filter((e) => e.caso === id).slice(0, 6);
  if (!rows.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = `<h3>Cambios recientes de esta ficha</h3>
    <ul class="chg-list">${rows.map((e) => `<li><span class="muted">${esc(formatTs(e.ts))}</span> <b>${esc(e.campo)}</b>: ${esc(short(e.antes))} → ${esc(short(e.despues))}</li>`).join("")}</ul>`;
}

function wireDialog() {
  $("#ficha-edit-btn").addEventListener("click", () => { state.editing = true; renderFicha(); });
  $("#ficha-cancel").addEventListener("click", () => { state.editing = false; renderFicha(); });
  $("#ficha-save").addEventListener("click", saveCaseEdits);
  $("#ficha-reset").addEventListener("click", resetCase);
  $("#ficha-docx").addEventListener("click", exportFicha);
  $("#ficha-run").addEventListener("click", () => {
    const id = state.ficha;
    $("#ficha").close();
    if (id) prefillRun(id);
  });
  $("#ficha-traz").addEventListener("click", () => {
    const id = state.ficha;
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
      .then((m) => m.default);
  }
  return mermaidReady;
}

function mermaidConfig() {
  const theme = document.documentElement.dataset.theme;
  if (theme === "dark") {
    return { startOnLoad: false, theme: "dark", flowchart: { htmlLabels: true, curve: "basis" } };
  }
  if (theme === "sepia") {
    return {
      startOnLoad: false, theme: "base",
      themeVariables: {
        fontFamily: "Arial, sans-serif", primaryColor: "#f4e8d0", primaryTextColor: "#3a2c1b",
        primaryBorderColor: "#b8a17c", lineColor: "#7a6a52", secondaryColor: "#efe0c4",
      },
      flowchart: { htmlLabels: true, curve: "basis" },
    };
  }
  return { startOnLoad: false, theme: "neutral", flowchart: { htmlLabels: true, curve: "basis" } };
}

function applyTheme(name, persist = true) {
  const theme = ["dark", "sepia"].includes(name) ? name : "light";
  if (theme === "light") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  document.querySelectorAll("[data-theme-set]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.themeSet === theme)));
  if (persist) localStorage.setItem(THEME_KEY, theme);
  if ($("#ficha").open && !state.editing && state.ficha) {
    const c = casoById(state.ficha);
    $("#ficha-diagram").innerHTML = '<p class="muted">Generando diagrama…</p>';
    renderDiagram(c, $("#ficha-diagram"));
  }
}

function wireTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved, false);
  document.querySelectorAll("[data-theme-set]").forEach((b) =>
    b.addEventListener("click", () => applyTheme(b.dataset.themeSet)));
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
    mermaid.initialize(mermaidConfig());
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
  $("#tests-q").addEventListener("input", renderTests);
  ["tests-repo", "tests-fw", "tests-estado"].forEach((id) => {
    $("#" + id).addEventListener("change", renderTests);
  });
  $("#tests-clear").addEventListener("click", () => {
    $("#tests-q").value = "";
    $("#tests-repo").value = "";
    $("#tests-fw").value = "";
    $("#tests-estado").value = "";
    renderTests();
  });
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

function loadEdits() {
  try { return JSON.parse(localStorage.getItem(EDITS_KEY)) || {}; } catch { return {}; }
}
function saveEdits(edits) { localStorage.setItem(EDITS_KEY, JSON.stringify(edits)); }
function hasEdits(id) {
  const all = loadEdits();
  return !!(all[id] && Object.keys(all[id]).length);
}
function applyStoredEdits() {
  const edits = loadEdits();
  for (const [id, fields] of Object.entries(edits)) {
    const caso = state.data.casos.find((x) => x.id === id);
    if (caso) Object.assign(caso, fields);
  }
}
function loadLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; }
}
function appendLog(entries) {
  if (!entries?.length) return;
  localStorage.setItem(LOG_KEY, JSON.stringify([...entries, ...loadLog()].slice(0, 3000)));
}
function formatTs(ts) {
  try {
    return new Date(ts).toLocaleString("es-VE", { dateStyle: "short", timeStyle: "short" });
  } catch { return ts; }
}
function short(value, max = 70) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function renderChanges() {
  const q = ($("#chg-q").value || "").trim().toLowerCase();
  const log = loadLog();
  const rows = log.filter((e) => !q || `${e.caso} ${e.campo} ${e.autor}`.toLowerCase().includes(q));
  const casos = new Set(log.map((e) => e.caso));
  $("#chg-count").textContent = `${rows.length} cambios · ${casos.size} casos con ediciones`;
  $("#chg-body").innerHTML = rows.length ? rows.map((e) => {
    const antes = e.antes ? esc(short(e.antes, 140)) : '<span class="muted">(vacío)</span>';
    const despues = e.despues ? esc(short(e.despues, 140)) : '<span class="muted">(vacío)</span>';
    return `<tr>
      <td style="white-space:nowrap">${esc(formatTs(e.ts))}</td>
      <td><button class="link" data-open="${esc(e.caso)}">${esc(e.caso)}</button></td>
      <td>${esc(e.campo)}</td>
      <td class="cell-diff">${antes}</td>
      <td class="cell-diff">${despues}</td>
      <td>${esc(e.autor || "—")}</td>
    </tr>`;
  }).join("") : '<tr><td colspan="6" class="muted">Sin cambios registrados todavía.</td></tr>';
}

function wireChanges() {
  $("#chg-q").addEventListener("input", renderChanges);
  $("#chg-author").value = localStorage.getItem(AUTHOR_KEY) || "";
  $("#chg-author").addEventListener("input", () =>
    localStorage.setItem(AUTHOR_KEY, $("#chg-author").value.trim()));
  $("#chg-body").onclick = (e) => {
    const b = e.target.closest("[data-open]");
    if (!b) return;
    switchTab("casos");
    openFicha(b.dataset.open);
  };
  $("#chg-json").addEventListener("click", exportCambiosJSON);
  $("#chg-docx").addEventListener("click", exportCambios);
  $("#chg-import").addEventListener("change", importCambios);
}

function exportCambiosJSON() {
  const bundle = { generated: new Date().toISOString(), edits: loadEdits(), log: loadLog() };
  download(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }), "trazabilidad_cambios.json");
}

async function importCambios(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== "object" || !data.edits) throw new Error("formato no reconocido");
    if (!confirm("¿Reemplazar los cambios guardados en este navegador con los del archivo?")) return;
    saveEdits(data.edits || {});
    localStorage.setItem(LOG_KEY, JSON.stringify(data.log || []));
    location.reload();
  } catch (err) {
    alert(`No se pudo importar: ${err.message}`);
  }
}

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

function heading(level, text) {
  const { Paragraph, TextRun } = docxLib();
  const size = level === 2 ? 32 : level === 3 ? 24 : 36;
  return new Paragraph({
    spacing: { before: size === 36 ? 360 : size === 32 ? 280 : 200, after: 120 },
    keepNext: true,
    children: [new TextRun({ text: String(text ?? ""), font: DOCX_FONT, size, color: "000000" })],
  });
}

function identityBlock() {
  const { AlignmentType } = docxLib();
  return para("EQUIPO PROMO 70 · SISTEMAS DE INFORMACIÓN — SI-10254 · LAPSO 2026-II", {
    run: { size: 21, color: "666666" },
    para: { alignment: AlignmentType.CENTER, spacing: { after: 60 } },
  });
}

function titleBlock(title, subtitle) {
  const { AlignmentType } = docxLib();
  return [
    identityBlock(),
    para(title, { run: { bold: true, size: 44 }, para: { alignment: AlignmentType.CENTER, spacing: { before: 200, after: 60 } } }),
    para(subtitle, { run: { size: 26, color: "666666" }, para: { alignment: AlignmentType.CENTER, spacing: { after: 280 } } }),
  ];
}

function dataTable(rows, widths) {
  const { Table, TableRow, TableCell, Paragraph, TextRun, WidthType, BorderStyle, ShadingType } = docxLib();
  const line = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const borders = { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders,
    rows: rows.map((cells, ri) => new TableRow({
      tableHeader: ri === 0,
      children: cells.map((value, ci) => new TableCell({
        width: widths ? { size: widths[ci], type: WidthType.PERCENTAGE } : undefined,
        shading: ri === 0 ? { type: ShadingType.CLEAR, color: "auto", fill: "e8f0f5" } : undefined,
        children: [new Paragraph({
          children: [new TextRun({ text: String(value ?? ""), bold: ri === 0, size: 18 })],
        })],
      })),
    })),
  });
}

function templateTable(rows) {
  const { Table, TableRow, TableCell, Paragraph, TextRun, WidthType, BorderStyle, ShadingType, TableLayoutType, AlignmentType } = docxLib();
  const border = { style: BorderStyle.SINGLE, size: 8, color: "000000" };
  const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
  const cellParagraphs = (value, bold) => (Array.isArray(value) ? value : [value ?? ""]).map((line) => new Paragraph({
    spacing: { after: 40, line: 252 },
    alignment: AlignmentType.LEFT,
    children: [new TextRun({ text: String(line), font: DOCX_FONT, size: 20, bold })],
  }));
  const cell = (value, { width, bold = false, fill } = {}) => new TableCell({
    width: width ? { size: width, type: WidthType.DXA } : undefined,
    shading: fill ? { type: ShadingType.CLEAR, color: "auto", fill } : undefined,
    margins: { top: 80, bottom: 80, left: 90, right: 90 },
    children: cellParagraphs(value, bold),
  });
  return new Table({
    width: { size: 9029, type: WidthType.DXA },
    columnWidths: [2167, 6862],
    layout: TableLayoutType.FIXED,
    alignment: AlignmentType.CENTER,
    borders,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: [
        cell("Campo", { width: 2167, bold: true, fill: "e8f0f5" }),
        cell("Contenido", { width: 6862, bold: true, fill: "e8f0f5" }),
      ] }),
      ...rows.map(([label, value]) => new TableRow({ cantSplit: true, children: [
        cell(label, { width: 2167 }),
        cell(value, { width: 6862 }),
      ] })),
    ],
  });
}

function buildDoc(children) {
  const { Document, Footer, Paragraph, TextRun, PageNumber, AlignmentType } = docxLib();
  return new Document({
    styles: {
      default: {
        document: {
          run: { font: DOCX_FONT, size: 22 },
          paragraph: { spacing: { line: 276, after: 120 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11909, height: 16834 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: [PageNumber.CURRENT], font: DOCX_FONT, size: 20, color: "666666" })],
          })],
        }),
      },
      children,
    }],
  });
}

const DOCX_FONT = "Arial";

function splitPasos(caso) {
  const flat = String(caso.pasos || "").replace(/\s+/g, " ").trim();
  let partes = flat.split(/(?=\b\d+[.)]\s)/).map((x) => x.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);
  if (!partes.length) partes = [String(caso.pasos || "—")];
  return partes.map((x, i) => `${i + 1}. ${x}`);
}

async function exportFicha() {
  const c = casoById(state.ficha);
  if (!c) return;
  try {
    const { Packer } = docxLib();
    const valor = (v) => v && v !== "—" ? v : "";
    const trazabilidad = [
      valor(c.historias) && `Historia(s): ${c.historias}`,
      valor(c.cu) && `CU: ${c.cu}`,
      valor(c.rf) && `RF: ${c.rf}`,
      valor(c.rnf) && `RNF: ${c.rnf}`,
      valor(c.rn) && `RN: ${c.rn}`,
    ].filter(Boolean).join(" · ");
    const table = templateTable([
      ["Identificador", c.id],
      ["Título", c.titulo],
      ["Trazabilidad", trazabilidad],
      ["Precondiciones", c.precondiciones],
      ["Pasos y datos", splitPasos(c)],
      ["Resultado esperado", c.resultado],
      ["Prioridad", c.prioridad],
      ["Tipo de ejecución", c.tipo_ejecucion],
      ["Responsable y estado", c.responsable],
    ]);
    const children = [heading(2, `Caso de prueba · ${c.id}`), table];
    const blob = await Packer.toBlob(buildDoc(children));
    download(blob, `${c.id}_ficha.docx`);
  } catch (err) {
    alert(err.message);
  }
}

async function exportRegistro() {
  const runs = loadRuns();
  if (!runs.length) { alert("No hay corridas registradas."); return; }
  try {
    const { Packer } = docxLib();
    const children = [
      ...titleBlock("Registro de corrida · QA", `Generado ${new Date().toLocaleString("es-VE")} · ${runs.length} corridas`),
      heading(1, "1. Corridas"),
      dataTable([
        ["run_id", "Fecha", "Caso", "Entorno", "SHA", "CAT-S1", "Resultado", "Defecto", "Evidencia"],
        ...runs.map((r) => [r.run_id, r.fecha, r.caso, r.entorno, r.sha, r.cat, r.resultado, r.defecto, r.evidencia]),
      ], [11, 10, 12, 9, 12, 9, 9, 10, 18]),
    ];
    const blob = await Packer.toBlob(buildDoc(children));
    download(blob, "registro_corrida.docx");
  } catch (err) {
    alert(err.message);
  }
}

async function exportCambios() {
  const log = loadLog();
  if (!log.length) { alert("No hay cambios registrados."); return; }
  try {
    const { Packer } = docxLib();
    const children = [
      ...titleBlock("Trazabilidad de cambios · QA", `Generado ${new Date().toLocaleString("es-VE")} · ${log.length} cambios`),
      heading(1, "1. Cambios"),
      dataTable([
        ["Fecha", "Caso", "Campo", "Antes", "Después", "Autor"],
        ...log.map((e) => [formatTs(e.ts), e.caso, e.campo, short(e.antes, 90), short(e.despues, 90), e.autor || "—"]),
      ], [15, 11, 14, 24, 24, 12]),
    ];
    const blob = await Packer.toBlob(buildDoc(children));
    download(blob, "trazabilidad_cambios.docx");
  } catch (err) {
    alert(err.message);
  }
}
