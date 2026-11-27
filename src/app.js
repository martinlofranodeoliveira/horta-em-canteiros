import { renderSvgPlate } from "./plate.js";
import {
  normalizePlan,
  layoutPlan,
  parseCentimeters,
  formatCentimeters,
  parsePlan,
  serializePlan,
  renderCsv,
  createExample,
  LIMITS,
} from "./engine.js";

export function mountApp(document, options = {}) {
  const window = document.defaultView;
  const byId = (id) => document.getElementById(id);
  const handlers = [];
  let destroyed = false;
  let plan = normalizePlan(createExample());
  let selected = plan.beds[0]?.id ?? null;
  let undo = [],
    redo = [],
    epoch = 0,
    pending = null,
    dirtyDocument = false;
  let bedBaseline = "",
    siteBaseline = "";
  const metricFields = {
    xMm: "bed-x",
    yMm: "bed-y",
    widthMm: "bed-width",
    heightMm: "bed-height",
    marginMm: "bed-margin",
    columnSpacingMm: "bed-column",
    rowSpacingMm: "bed-row",
  };
  const inputIds = [
    "bed-label",
    "bed-crop",
    ...Object.values(metricFields),
    "bed-color",
  ];
  const siteIds = ["plan-name", "site-width", "site-height", "site-gap"];
  const signature = (ids) => JSON.stringify(ids.map((id) => byId(id).value));
  const bedDirty = () => signature(inputIds) !== bedBaseline;
  const siteDirty = () => signature(siteIds) !== siteBaseline;
  function on(node, event, handler) {
    node.addEventListener(event, handler);
    handlers.push(() => node.removeEventListener(event, handler));
  }
  function notice(text) {
    byId("notice").textContent = text;
  }
  function error(id, message = "") {
    byId(id).textContent = message;
    byId(id).hidden = !message;
  }
  function guardDraft() {
    if (bedDirty() || siteDirty()) {
      notice(
        "Há uma edição não aplicada. Aplique ou descarte as medidas antes de continuar.",
      );
      return false;
    }
    return true;
  }
  function draftLabel() {
    byId("draft-status").textContent = bedDirty()
      ? "Edição ainda não aplicada à planta."
      : "";
  }
  function emptyBed() {
    return {
      id: "canteiro-novo",
      label: "Novo canteiro",
      crop: "Cultura a definir",
      xMm: 0,
      yMm: 0,
      widthMm: Math.min(1200, plan.site.widthMm),
      heightMm: Math.min(2000, plan.site.heightMm),
      marginMm: 150,
      columnSpacingMm: 300,
      rowSpacingMm: 300,
      color: "leaf",
    };
  }
  function fillBed() {
    const bed = plan.beds.find((b) => b.id === selected) ?? emptyBed();
    byId("bed-heading").textContent = selected
      ? "Editar canteiro"
      : "Novo canteiro";
    byId("bed-tag").textContent = selected
      ? `#${plan.beds.findIndex((b) => b.id === selected) + 1}`
      : "Nova ficha";
    byId("bed-label").value = bed.label;
    byId("bed-crop").value = bed.crop;
    for (const [key, id] of Object.entries(metricFields))
      byId(id).value = formatCentimeters(bed[key]);
    byId("bed-color").value = bed.color;
    byId("save-bed").textContent = selected
      ? "Aplicar medidas"
      : "Adicionar canteiro";
    byId("delete-bed").disabled = !selected;
    bedBaseline = signature(inputIds);
    error("bed-error");
    draftLabel();
  }
  function fillSite() {
    byId("plan-name").value = plan.name;
    for (const [key, id] of [
      ["widthMm", "site-width"],
      ["heightMm", "site-height"],
      ["gapMm", "site-gap"],
    ])
      byId(id).value = formatCentimeters(plan.site[key]);
    siteBaseline = signature(siteIds);
    error("site-error");
  }
  function cancelPending() {
    pending = null;
    byId("replace-panel").hidden = true;
  }
  function invalidate() {
    epoch++;
    cancelPending();
  }
  function commit(candidate, message, nextSelected = selected, history = true) {
    const valid = normalizePlan(candidate);
    if (history) {
      undo.push(plan);
      if (undo.length > 20) undo.shift();
      redo = [];
    }
    plan = valid;
    selected = valid.beds.some((b) => b.id === nextSelected)
      ? nextSelected
      : (valid.beds[0]?.id ?? null);
    dirtyDocument = true;
    invalidate();
    render();
    notice(message);
  }
  function choose(id) {
    if (id === selected) return;
    if (!guardDraft()) return;
    const focusArea = document.activeElement?.closest?.("#bed-list")
      ? "bed-list"
      : document.activeElement?.closest?.("#plan-canvas")
        ? "plan-canvas"
        : null;
    selected = id;
    fillBed();
    renderDrawing();
    if (focusArea)
      byId(focusArea).querySelector(`[data-bed-id="${id}"]`)?.focus();
  }
  function showReplace(candidate, title, description, action = "replace") {
    // A newer explicit replacement intent supersedes any slow file read.
    // A completed import already owns its current epoch.
    if (action !== "import") epoch++;
    pending = { candidate, title, description, action, selected, epoch };
    byId("replace-title").textContent = title;
    byId("replace-description").textContent = description;
    byId("replace-panel").hidden = false;
    notice("Confira a confirmação antes de trocar o planejamento.");
  }
  function renderDrawing() {
    const result = layoutPlan(plan);
    byId("plan-heading").textContent = plan.name;
    byId("site-dimensions").textContent =
      `Terreno ${formatCentimeters(plan.site.widthMm)} × ${formatCentimeters(plan.site.heightMm)} cm · corredor mínimo ${formatCentimeters(plan.site.gapMm)} cm`;
    const xml = new window.DOMParser().parseFromString(
      renderSvgPlate(plan),
      "image/svg+xml",
    );
    if (xml.querySelector("parsererror"))
      throw new Error("Não foi possível montar a planta.");
    const svg = document.importNode(xml.documentElement, true);
    // The HTML list is the interactive legend; downloads keep the full SVG plate.
    svg.querySelector("[data-legend]")?.remove();
    svg.setAttribute("width", String(plan.site.widthMm + 600));
    svg.setAttribute("height", String(plan.site.heightMm + 1100));
    svg.setAttribute(
      "viewBox",
      `-300 -650 ${plan.site.widthMm + 600} ${plan.site.heightMm + 1100}`,
    );
    const ns = "http://www.w3.org/2000/svg";
    const grid = document.createElementNS(ns, "pattern");
    grid.setAttribute("id", "horta-meter-grid");
    grid.setAttribute("width", "1000");
    grid.setAttribute("height", "1000");
    grid.setAttribute("patternUnits", "userSpaceOnUse");
    const tile = document.createElementNS(ns, "rect");
    tile.setAttribute("width", "1000");
    tile.setAttribute("height", "1000");
    tile.setAttribute("fill", "#f2f2df");
    tile.setAttribute("stroke", "#c3cab3");
    tile.setAttribute("stroke-width", "9");
    grid.append(tile);
    const defs = document.createElementNS(ns, "defs");
    defs.append(grid);
    const ground = svg.querySelector(":scope > rect");
    if (ground) ground.setAttribute("fill", "url(#horta-meter-grid)");
    svg.prepend(defs);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "Planta em escala do planejamento");
    for (const group of svg.querySelectorAll("[data-bed-id]")) {
      const id = group.getAttribute("data-bed-id");
      const bed = plan.beds.find((b) => b.id === id);
      if (!bed) continue;
      group.setAttribute("role", "button");
      group.setAttribute("tabindex", "0");
      group.setAttribute("aria-label", `Selecionar ${bed.label}`);
      group.setAttribute("aria-pressed", String(id === selected));
      if (id === selected) group.classList.add("selected");
    }
    byId("plan-canvas").replaceChildren(svg);
    const squareMetres = (area) =>
      (area / 1000000).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) +
      " m²";
    const metrics = [
      ["Canteiros", plan.beds.length.toLocaleString("pt-BR")],
      ["Posições", result.totalPlants.toLocaleString("pt-BR")],
      ["Área de canteiros", squareMetres(result.bedAreaMm2)],
      ["Área livre", squareMetres(result.freeAreaMm2)],
    ];
    byId("plan-summary").replaceChildren(
      ...metrics.map(([label, value]) => {
        const group = document.createElement("div");
        const title = document.createElement("dt");
        const number = document.createElement("dd");
        title.textContent = label;
        number.textContent = value;
        group.append(title, number);
        return group;
      }),
    );
    const list = byId("bed-list");
    list.replaceChildren();
    if (!plan.beds.length) {
      const p = document.createElement("p");
      p.textContent = "O terreno está vazio. Use Novo canteiro para começar.";
      list.append(p);
    }
    for (const bed of plan.beds) {
      const layout = result.beds.find((b) => b.id === bed.id);
      const row = document.createElement("button");
      row.type = "button";
      row.className = "bed-row";
      row.dataset.bedId = bed.id;
      row.setAttribute("aria-pressed", String(selected === bed.id));
      const swatch = document.createElement("span");
      swatch.className = `swatch ${bed.color}`;
      swatch.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = bed.label;
      const detail = document.createElement("small");
      detail.textContent = `${bed.crop} · ${formatCentimeters(bed.widthMm)} × ${formatCentimeters(bed.heightMm)} cm`;
      const origin = document.createElement("small");
      origin.textContent = `Origem X ${formatCentimeters(bed.xMm)} cm · Y ${formatCentimeters(bed.yMm)} cm`;
      text.append(title, detail, origin);
      const count = document.createElement("span");
      count.className = "count";
      count.textContent = `${layout.count} posições`;
      const grid = document.createElement("small");
      grid.textContent = `${layout.columns} col. × ${layout.rows} lin.`;
      count.append(grid);
      row.append(swatch, text, count);
      list.append(row);
    }
    byId("undo").disabled = !undo.length;
    byId("redo").disabled = !redo.length;
  }
  function render() {
    fillBed();
    fillSite();
    renderDrawing();
  }
  on(byId("bed-form"), "input", draftLabel);
  on(byId("bed-form"), "change", draftLabel);
  on(byId("new-bed"), "click", () => {
    if (guardDraft()) {
      selected = null;
      fillBed();
      renderDrawing();
      notice("Preencha a nova ficha e aplique as medidas para adicionar.");
      byId("bed-label").focus();
    }
  });
  on(byId("cancel-bed"), "click", () => {
    fillBed();
    notice("Edição do canteiro descartada. O terreno não foi alterado.");
  });
  on(byId("bed-form"), "submit", (event) => {
    event.preventDefault();
    error("bed-error");
    if (siteDirty()) {
      error(
        "bed-error",
        "Aplique primeiro a edição do terreno; ela permanece preenchida.",
      );
      return;
    }
    try {
      let id = selected;
      if (!id) {
        let n = 1;
        while (plan.beds.some((b) => b.id === `canteiro-${n}`)) n++;
        id = `canteiro-${n}`;
      }
      const bed = {
        id,
        label: byId("bed-label").value,
        crop: byId("bed-crop").value,
      };
      for (const [key, field] of Object.entries(metricFields))
        bed[key] = parseCentimeters(byId(field).value);
      bed.color = byId("bed-color").value;
      const beds = selected
        ? plan.beds.map((b) => (b.id === selected ? bed : b))
        : [...plan.beds, bed];
      commit(
        { ...plan, beds },
        "Medidas aplicadas. Guarde o JSON para preservar este planejamento.",
        id,
      );
    } catch (e) {
      error("bed-error", e.message);
      notice(
        "A edição não foi aplicada; o planejamento anterior está preservado.",
      );
    }
  });
  on(byId("site-form"), "submit", (event) => {
    event.preventDefault();
    error("site-error");
    if (bedDirty()) {
      error(
        "site-error",
        "Aplique ou descarte a edição do canteiro antes de alterar o terreno.",
      );
      return;
    }
    try {
      commit(
        {
          ...plan,
          name: byId("plan-name").value,
          site: {
            widthMm: parseCentimeters(byId("site-width").value),
            heightMm: parseCentimeters(byId("site-height").value),
            gapMm: parseCentimeters(byId("site-gap").value),
          },
        },
        "Terreno atualizado. Todos os canteiros foram validados.",
      );
    } catch (e) {
      error("site-error", e.message);
      notice("O terreno anterior permanece válido; confira as medidas.");
    }
  });
  on(byId("cancel-site"), "click", () => {
    fillSite();
    notice("Edição do terreno descartada. O canteiro não foi alterado.");
  });
  on(byId("delete-bed"), "click", () => {
    if (!selected || !guardDraft()) return;
    const bed = plan.beds.find((b) => b.id === selected);
    showReplace(
      { ...plan, beds: plan.beds.filter((b) => b.id !== selected) },
      "Excluir este canteiro?",
      `${bed.label} será removido da planta. Você poderá desfazer nesta sessão.`,
      "delete",
    );
  });
  for (const action of ["undo", "redo"])
    on(byId(action), "click", () => {
      const from = action === "undo" ? undo : redo;
      const to = action === "undo" ? redo : undo;
      if (!from.length || !guardDraft()) return;
      to.push(plan);
      if (to.length > 20) to.shift();
      const previous = from.pop();
      commit(
        previous,
        action === "undo" ? "Última alteração desfeita." : "Alteração refeita.",
        selected,
        false,
      );
    });
  on(byId("bed-list"), "click", (event) => {
    const row = event.target.closest("[data-bed-id]");
    if (row) choose(row.dataset.bedId);
  });
  on(byId("plan-canvas"), "click", (event) => {
    const row = event.target.closest("[data-bed-id]");
    if (row) choose(row.dataset.bedId);
  });
  on(byId("plan-canvas"), "keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      const row = event.target.closest("[data-bed-id]");
      if (row) {
        event.preventDefault();
        choose(row.dataset.bedId);
      }
    }
  });
  on(byId("zoom"), "change", () => {
    byId("plan-canvas").style.width = `${Number(byId("zoom").value) * 100}%`;
    byId("plan-canvas").style.setProperty("--zoom", byId("zoom").value);
  });
  on(byId("replace-cancel"), "click", () => {
    invalidate();
    notice("Substituição cancelada. O plano atual foi mantido.");
  });
  on(byId("replace-confirm"), "click", () => {
    if (!pending || pending.epoch !== epoch) return;
    if (!guardDraft()) return;
    const next = pending;
    commit(
      next.candidate,
      next.action === "delete"
        ? "Canteiro excluído; você pode desfazer."
        : "Planejamento substituído. Guarde o JSON para preservá-lo.",
    );
  });
  on(byId("load-example"), "click", () => {
    if (guardDraft())
      showReplace(
        createExample(),
        "Carregar o exemplo fictício?",
        "O plano atual será substituído pelo exemplo. Guarde seu JSON antes; a alteração poderá ser desfeita nesta sessão.",
      );
  });
  on(byId("new-plan"), "click", () => {
    if (guardDraft())
      showReplace(
        {
          version: 1,
          name: "Meu planejamento",
          site: { widthMm: 6000, heightMm: 4000, gapMm: 500 },
          beds: [],
        },
        "Começar um plano vazio?",
        "O plano atual será substituído por um terreno de 600 × 400 cm sem canteiros. Você poderá desfazer nesta sessão.",
      );
  });
  const download =
    options.download ??
    (({ name, type, text }) => {
      const url = window.URL.createObjectURL(new window.Blob([text], { type }));
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    });
  for (const [id, extension, type, exporter] of [
    ["download-json", "json", "application/json;charset=utf-8", serializePlan],
    ["download-svg", "svg", "image/svg+xml;charset=utf-8", renderSvgPlate],
    ["download-csv", "csv", "text/csv;charset=utf-8", renderCsv],
  ])
    on(byId(id), "click", () => {
      try {
        download({
          name: `horta-em-canteiros.${extension}`,
          type,
          text: exporter(plan),
        });
        if (extension === "json") dirtyDocument = false;
        notice(
          (bedDirty() || siteDirty()
            ? "Arquivo do plano aplicado; a edição não aplicada ficou fora da exportação. "
            : "") +
            "Arquivo preparado. Confira se o navegador concluiu o download.",
        );
      } catch (e) {
        notice(`Não foi possível exportar: ${e.message}`);
      }
    });
  on(byId("import-file"), "change", () => {
    const token = ++epoch;
    cancelPending();
    const file = byId("import-file").files?.[0];
    byId("import-file").value = "";
    if (!file) return;
    if (file.size > LIMITS.maxBytes) {
      notice(
        "O JSON ultrapassa o limite de 256 KiB. O plano atual foi mantido.",
      );
      return;
    }
    notice("Lendo o JSON para conferência; o plano atual continua intacto.");
    const reader = new window.FileReader();
    reader.onload = () => {
      if (destroyed || token !== epoch) return;
      try {
        const text = new TextDecoder("utf-8", {
          fatal: true,
          ignoreBOM: true,
        }).decode(reader.result);
        const candidate = parsePlan(text);
        const result = layoutPlan(candidate);
        showReplace(
          candidate,
          "Conferir o JSON antes de abrir",
          `${candidate.name}: ${candidate.beds.length} canteiros e ${result.totalPlants} posições. Confirmar substitui o plano atual; guarde seu JSON antes.`,
          "import",
        );
      } catch (e) {
        notice(`JSON recusado: ${e.message}. O plano atual foi mantido.`);
      }
    };
    reader.onerror = () => {
      if (!destroyed && token === epoch)
        notice(
          "Falha ao ler o arquivo. Tente um JSON acessível; o plano atual foi mantido.",
        );
    };
    reader.readAsArrayBuffer(file);
  });
  on(window, "beforeunload", (event) => {
    if (dirtyDocument || bedDirty() || siteDirty()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  render();
  return {
    destroy() {
      destroyed = true;
      epoch++;
      handlers.splice(0).forEach((remove) => remove());
    },
  };
}
