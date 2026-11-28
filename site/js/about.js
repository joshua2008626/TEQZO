// Interactive technical presentation for the TEQZO About page.
import { SOURCE_LABELS } from "./logic.js";
import {
  GITHUB_REPO_URL, VERIFIED_COUNTS, TECH_STACK, ARCHITECTURE_LAYERS, CODE_TABS,
  DB_TABLES, SQL_OPERATIONS, PIPELINE_STAGES, OOP_CARDS, DBMS_CARDS, TEAM_MEMBERS,
} from "./aboutData.js";

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "text") el.textContent = v;
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function svgEl(tag, attrs, ...kids) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v != null) el.setAttribute(k, String(v));
  }
  for (const kid of kids.flat()) {
    if (kid) el.append(kid);
  }
  return el;
}

function techIcon(id) {
  const icons = {
    java: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("path", { d: "M10 21h10a4 4 0 0 0 4-4v-2H8v2a4 4 0 0 0 2 4Zm12-5h2a2 2 0 0 1 0 4h-2", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round" }),
      svgEl("path", { d: "M7 25h16M13 6c-2 2 2 4 0 6M18 5c-2 2 2 4 0 6", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round" })),
    mysql: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("ellipse", { cx: 16, cy: 8, rx: 9, ry: 3.5, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
      svgEl("path", { d: "M7 8v16c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5V8M7 16c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5", fill: "none", stroke: "currentColor", "stroke-width": 2 })),
    jdbc: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("rect", { x: 4, y: 7, width: 8, height: 8, rx: 2, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
      svgEl("rect", { x: 20, y: 17, width: 8, height: 8, rx: 2, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
      svgEl("path", { d: "M12 11h6v10h2", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round" })),
    html: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("path", { d: "M12 10 6 16l6 6M20 10l6 6-6 6M18 7l-4 18", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })),
    css: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("rect", { x: 5, y: 5, width: 22, height: 22, rx: 5, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
      svgEl("path", { d: "M5 12h22M13 12v15", fill: "none", stroke: "currentColor", "stroke-width": 2 })),
    js: svgEl("svg", { viewBox: "0 0 32 32", width: 28, height: 28, "aria-hidden": "true" },
      svgEl("rect", { x: 4, y: 4, width: 24, height: 24, rx: 5, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
      svgEl("path", { d: "M13 12v9a3 3 0 0 1-3 3h-1M22 14a3 3 0 0 0-3-2c-1.7 0-3 1-3 2.3 0 1.4 1.2 2 3 2.6 1.8.6 3 1.2 3 2.8 0 1.5-1.3 2.5-3.2 2.5-1.5 0-2.7-.6-3.3-1.5", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round" })),
  };
  return icons[id] || icons.java;
}

const KEYWORDS = new Set([
  "public", "private", "protected", "static", "final", "class", "interface", "record", "extends", "implements",
  "return", "if", "else", "for", "while", "try", "catch", "finally", "throw", "throws", "new", "void", "boolean",
  "int", "long", "double", "var", "const", "let", "function", "export", "import", "from", "null", "true", "false",
  "SELECT", "FROM", "JOIN", "LEFT", "ON", "WHERE", "GROUP", "BY", "HAVING", "ORDER", "LIMIT", "OFFSET", "AS",
  "AND", "OR", "NOT", "IS", "NULL", "CASE", "WHEN", "THEN", "ELSE", "END", "CREATE", "TABLE", "IF", "EXISTS",
  "PRIMARY", "KEY", "FOREIGN", "REFERENCES", "CONSTRAINT", "INDEX", "ENGINE", "DEFAULT", "CHARSET", "ASC", "DESC",
  "COUNT", "SUM", "AVG", "MAX", "MIN", "DISTINCT", "VARCHAR", "DECIMAL", "BIGINT", "SMALLINT", "TINYINT", "TEXT",
  "BOOLEAN", "CHAR", "INT",
]);

function tokenizeLine(line) {
  const out = [];
  const re = /(\/\/.*$|--.*$|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let last = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const tok = m[0];
    let cls = null;
    if (tok.startsWith("//") || tok.startsWith("--") || tok.startsWith("/*")) cls = "tok-com";
    else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) cls = "tok-str";
    else if (/^\d/.test(tok)) cls = "tok-num";
    else if (KEYWORDS.has(tok)) cls = "tok-kw";
    else if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) cls = "tok-type";
    out.push(cls ? h("span", { class: cls }, tok) : tok);
    last = re.lastIndex;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function renderCodeBlock(code, highlightLines = [], compact = false) {
  const hl = new Set(highlightLines);
  const lines = String(code || "").split("\n");
  return h("pre", { class: "code-pre" + (compact ? " is-compact" : "") },
    h("code", null, lines.map((line, i) => {
      const n = i + 1;
      return h("span", { class: "code-line" + (hl.has(n) ? " is-hl" : "") },
        h("span", { class: "ln", "aria-hidden": "true" }, String(n)),
        h("span", { class: "lc" }, ...tokenizeLine(line), "\n"));
    })));
}

function copyText(text, btn) {
  const prev = btn.textContent;
  const done = () => {
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = prev; }, 1600);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  } else {
    const ta = h("textarea", { style: "position:fixed;left:-9999px" }, text);
    document.body.append(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch { /* ignore */ }
    ta.remove();
  }
}

function sectionHeader(kicker, title, subtitle) {
  return h("div", { class: "ab-sec-head" },
    h("span", { class: "ab-kicker" }, kicker),
    h("h2", null, title),
    subtitle ? h("p", { class: "lede" }, subtitle) : null);
}

export function renderAboutPage({ meta, brandCount, onTryQuery }) {
  const by = meta.bySource || {};
  const jumpLinks = [
    ["ab-intro", "Overview"],
    ["ab-stack", "Tech Stack"],
    ["ab-arch", "Architecture"],
    ["ab-code", "Source Code"],
    ["ab-db", "Database & ER"],
    ["ab-rec", "Recommendations"],
    ["ab-oop", "OOP Viva"],
    ["ab-dbms", "DBMS"],
    ["ab-data", "Data Stats"],
    ["ab-team", "Team"],
  ];

  const jumpBar = h("nav", { class: "ab-jump", "aria-label": "About sections" },
    jumpLinks.map(([id, label]) =>
      h("button", {
        type: "button", class: "ab-jump-btn",
        onclick: () => {
          const target = document.getElementById(id);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, label)));

  // ------------------------------------------------------------------ SECTION 1: PROJECT INTRODUCTION
  const stats = [
    [meta.devices.toLocaleString("en-US"), "Phones in Web Export", `${brandCount} brands · exported ${meta.generated}`],
    [String(VERIFIED_COUNTS.mysqlTables), "MySQL Relational Tables", "brand, device, specification, core, extras, price"],
    [String(VERIFIED_COUNTS.scoringDimensions), "Scoring Dimensions", "Deterministic 0–100 weighted engine"],
    [`${VERIFIED_COUNTS.javaTests} + ${VERIFIED_COUNTS.pythonTests} + ${VERIFIED_COUNTS.jsTests}`, "Automated Tests", "Java + Python ETL + Browser JS passing"],
  ];

  const introSec = h("section", { id: "ab-intro", class: "ab-hero" },
    h("div", { class: "ab-hero-top" },
      h("span", { class: "ab-badge" }, "Engineering Showcase & Technical Presentation"),
      h("h1", null, "Inside TEQZO"),
      h("p", { class: "ab-subtitle" },
        "Engineering smarter smartphone discovery through Java, Database Management Systems and intelligent specification analysis."),
      h("p", { class: "lede" },
        "TEQZO is a smartphone finder, comparison, and recommendation system designed around strict data honesty. Every specification, price, and score is derived strictly from verified dataset rows — missing attributes remain \"Not listed\" and are never guessed.")),
    h("div", { class: "ab-stats" }, stats.map(([val, label, note]) =>
      h("div", { class: "ab-stat" },
        h("strong", null, val),
        h("span", { class: "ab-stat-label" }, label),
        h("span", { class: "ab-stat-note" }, note)))),
    h("div", { class: "ab-grid-2" },
      h("article", { class: "ab-card" },
        h("h3", null, "Problem Statement"),
        h("p", null, "Smartphone buyers and students comparing hardware face fragmented spec sheets, inconsistent units, marketing hype, and comparison tools that silently guess missing specs or hide currency differences.")),
      h("article", { class: "ab-card" },
        h("h3", null, "Project Objectives"),
        h("ul", { class: "ab-list" },
          h("li", null, "Build a clean layered Core Java + MySQL application with plain JDBC and zero heavy ORM/web frameworks."),
          h("li", null, "Normalize messy multi-source hardware text into queryable relational tables."),
          h("li", null, "Provide deterministic natural-language requirement parsing, transparent scoring, and side-by-side comparison."),
          h("li", null, "Export a faithful static JSON snapshot for fast browser discovery on GitHub Pages."))),
      h("article", { class: "ab-card" },
        h("h3", null, "Core Java / MySQL Edition"),
        h("p", null, "Runs locally via Main.java (console UI) and optional TeqzoApiServer.java. Connects live to MySQL 8 (tech_finder) using JDBC PreparedStatements and NamedSql parameter binding.")),
      h("article", { class: "ab-card ab-card-accent" },
        h("h3", null, "Browser Edition (This Website)"),
        h("p", null, "Hosted on GitHub Pages (site/). Does NOT connect directly to MySQL; instead, database/export_site_data.py exports JSON bundles (devices.json, prices.json, specs/*.json) that run 100% client-side in JavaScript."))));

  // ------------------------------------------------------------------ SECTION 2: TECHNOLOGY STACK
  const stackSec = h("section", { id: "ab-stack", class: "ab-sec" },
    sectionHeader("02 · Technology Stack", "Technologies Powering TEQZO",
      "A clear separation between the Core Java + MySQL backend and the static Browser Edition, bridged by Python ETL scripts."),
    h("div", { class: "ab-stack-grid" }, TECH_STACK.map((t) =>
      h("article", { class: `ab-card ab-tech tone-${t.color}` },
        h("div", { class: "ab-tech-top" },
          h("span", { class: "ab-tech-icon" }, techIcon(t.id)),
          h("span", { class: "ab-edition-pill" }, t.edition)),
        h("h3", null, t.name),
        h("p", { class: "ab-tech-purpose" }, t.purpose),
        h("p", { class: "small muted" }, h("strong", null, "Where used: "), t.whereUsed),
        h("p", { class: "small" }, t.explanation),
        h("div", { class: "ab-files" }, t.files.map((f) => h("code", null, f)))))),
    h("div", { class: "ab-callout" },
      h("strong", null, "Python 3 Data Pipeline (Offline ETL): "),
      h("span", null, "Scripts in "), h("code", null, "database/"),
      h("span", null, " (gsmarena_to_mysql.py, build_device_core_v4.py, build_device_extras.py, import_flipkart.py, import_mobiles2025.py, export_site_data.py) clean CSVs, normalize units into MySQL, and export static JSON for GitHub Pages.")));

  // ------------------------------------------------------------------ SECTION 3: INTERACTIVE SYSTEM ARCHITECTURE
  let activeLayerId = ARCHITECTURE_LAYERS[0].id;
  const archInspector = h("div", { class: "ab-inspector" });
  const archNodes = h("div", { class: "ab-arch-flow" });

  function drawArch() {
    const active = ARCHITECTURE_LAYERS.find((l) => l.id === activeLayerId) || ARCHITECTURE_LAYERS[0];
    archNodes.replaceChildren(...ARCHITECTURE_LAYERS.flatMap((layer, idx) => {
      const btn = h("button", {
        type: "button",
        class: "ab-layer-node" + (layer.id === activeLayerId ? " is-active" : ""),
        "aria-pressed": String(layer.id === activeLayerId),
        onclick: () => { activeLayerId = layer.id; drawArch(); }
      },
        h("span", { class: "ab-layer-tier" }, layer.tier),
        h("strong", null, layer.name),
        h("span", { class: "ab-layer-sub" }, layer.classes.slice(0, 3).join(" · ")));
      const arrow = idx < ARCHITECTURE_LAYERS.length - 1
        ? h("div", { class: "ab-flow-arrow", "aria-hidden": "true" },
            h("span", { class: "ab-arrow-line" }),
            h("span", { class: "ab-arrow-label" }, idx === 0 ? "DTOs / Filters ↓ ↑ Views" : idx === 1 ? "Repository Interfaces ↓ ↑ Domain Rows" : "JDBC PreparedStatement ↓ ↑ ResultSet"))
        : null;
      return arrow ? [btn, arrow] : [btn];
    }));

    archInspector.replaceChildren(
      h("div", { class: "ab-insp-head" },
        h("span", { class: "ab-badge" }, active.tier),
        h("h3", null, active.name)),
      h("p", null, active.summary),
      h("div", { class: "ab-insp-meta" },
        h("div", null, h("strong", null, "Technologies: "), active.technologies.join(", ")),
        h("div", null, h("strong", null, "Communication: "), active.communicatesWith)),
      h("div", { class: "ab-files" }, active.classes.map((c) => h("code", null, c))),
      h("div", { class: "ab-code-head" }, h("span", null, active.excerptFile)),
      renderCodeBlock(active.excerpt, [], true));
  }

  const archSec = h("section", { id: "ab-arch", class: "ab-sec" },
    sectionHeader("03 · Interactive System Architecture", "How TEQZO Works",
      "Click any layer in the Core Java four-tier architecture to inspect its actual Java classes, JDBC interactions, and source code."),
    h("div", { class: "ab-arch-wrap" }, archNodes, archInspector));
  drawArch();

  // ------------------------------------------------------------------ SECTION 4: EXPLORE THE SOURCE CODE
  let activeCodeTab = CODE_TABS[0].id;
  const codeTabBar = h("div", { class: "tabs", role: "tablist", "aria-label": "Source code languages" });
  const codeBody = h("div", { class: "ab-code-list" });

  function drawCode() {
    const tab = CODE_TABS.find((t) => t.id === activeCodeTab) || CODE_TABS[0];
    codeTabBar.replaceChildren(...CODE_TABS.map((t) =>
      h("button", {
        type: "button", class: "btn", role: "tab",
        "aria-selected": String(t.id === activeCodeTab),
        "aria-pressed": String(t.id === activeCodeTab),
        onclick: () => { activeCodeTab = t.id; drawCode(); }
      }, t.label)));

    codeBody.replaceChildren(...tab.items.map((item) => {
      let expanded = false;
      const preWrap = h("div", { class: "ab-code-wrap" }, renderCodeBlock(item.code, item.highlightLines, false));
      const toggleBtn = h("button", {
        type: "button", class: "btn btn-sm",
        onclick: () => {
          expanded = !expanded;
          preWrap.classList.toggle("is-expanded", expanded);
          toggleBtn.textContent = expanded ? "Collapse" : "Expand full snippet";
        }
      }, "Expand full snippet");
      const copyBtn = h("button", {
        type: "button", class: "btn btn-sm",
        onclick: (e) => copyText(item.code, e.currentTarget)
      }, "Copy code");

      return h("article", { class: "ab-card ab-code-card" },
        h("div", { class: "ab-code-card-top" },
          h("div", null,
            h("h3", null, item.title),
            h("code", { class: "ab-file-pill" }, item.file)),
          h("div", { class: "actions" }, toggleBtn, copyBtn)),
        h("p", { class: "small muted" }, item.contribution),
        preWrap);
    }));
  }

  const codeSec = h("section", { id: "ab-code", class: "ab-sec" },
    sectionHeader("04 · Explore Our Code", "Explore Our Code",
      "Real excerpts taken directly from the TEQZO repository (no secrets or credentials exposed). Highlighted lines mark core engineering logic."),
    h("div", { class: "ab-code-bar" },
      codeTabBar,
      h("a", { class: "btn primary", href: GITHUB_REPO_URL, target: "_blank", rel: "noopener noreferrer" }, "View Full Source Code on GitHub ↗")),
    codeBody);
  drawCode();

  // ------------------------------------------------------------------ SECTION 5: DATABASE DESIGN & ER DIAGRAM
  let activeTableId = "device_core_v4";
  const erGrid = h("div", { class: "ab-er-grid" });
  const dbInspector = h("div", { class: "ab-inspector" });

  function drawDb() {
    const tbl = DB_TABLES.find((t) => t.id === activeTableId) || DB_TABLES[0];
    erGrid.replaceChildren(...DB_TABLES.map((t) =>
      h("button", {
        type: "button",
        class: "ab-er-table" + (t.id === activeTableId ? " is-active" : ""),
        "aria-pressed": String(t.id === activeTableId),
        onclick: () => { activeTableId = t.id; drawDb(); }
      },
        h("div", { class: "ab-er-title" },
          h("strong", null, t.name),
          h("span", { class: "ab-er-role" }, t.role)),
        h("ul", { class: "ab-er-cols" }, t.columns.slice(0, 5).map((c) =>
          h("li", null,
            c.key ? h("span", { class: "ab-key-tag" }, c.key) : null,
            h("span", { class: "ab-col-name" }, c.name),
            h("span", { class: "ab-col-type" }, c.type)))))));

    dbInspector.replaceChildren(
      h("div", { class: "ab-insp-head" },
        h("span", { class: "ab-badge" }, `PK: ${tbl.pk}`),
        h("h3", null, tbl.name)),
      h("p", null, tbl.purpose),
      h("p", { class: "small" }, h("strong", null, "Contribution: "), tbl.contribution),
      tbl.fks.length
        ? h("p", { class: "small muted" }, h("strong", null, "Relationships: "), tbl.fks.map((f) => `${f.col} → ${f.target} (${f.type})`).join("; "))
        : h("p", { class: "small muted" }, h("strong", null, "Relationships: "), "Parent reference table for device and device_core_v4."),
      h("h4", { class: "ab-subh" }, "Columns & Data Types"),
      h("div", { class: "ab-table-scroll" },
        h("table", { class: "ab-mini-table" },
          h("thead", null, h("tr", null, ["Column", "Type", "Key", "Notes"].map((x) => h("th", null, x)))),
          h("tbody", null, tbl.columns.map((c) =>
            h("tr", null, h("td", null, h("code", null, c.name)), h("td", null, c.type), h("td", null, c.key || "—"), h("td", null, c.note)))))),
      h("h4", { class: "ab-subh" }, "Example SQL Query Used in TEQZO"),
      renderCodeBlock(tbl.exampleSql, [], true));
  }

  const erConnectors = h("div", { class: "ab-er-rel-strip" },
    h("span", { class: "ab-rel-pill" }, "brand (1) ──< (N) device_core_v4 [fk_device_core_v4_brand]"),
    h("span", { class: "ab-rel-pill" }, "brand (1) ──< (N) device"),
    h("span", { class: "ab-rel-pill" }, "device (1) ──< (N) device_specification"),
    h("span", { class: "ab-rel-pill" }, "device_core_v4 (1) ── (1) device_extras_v1"),
    h("span", { class: "ab-rel-pill" }, "device (1) ──< (0..N) device_price_v1"));

  const dbSec = h("section", { id: "ab-db", class: "ab-sec" },
    sectionHeader("05 · Database Architecture", "Database Architecture & Interactive ER Diagram",
      "Inspect the actual 6-table tech_finder schema from database/schema.sql and database/pipeline/*.py. Click any table card to explore its keys and SQL."),
    erConnectors,
    h("div", { class: "ab-db-layout" }, erGrid, dbInspector),
    h("h3", { class: "ab-subh", style: "margin-top:28px" }, "How SQL Powers TEQZO"),
    h("div", { class: "ab-grid-3" }, SQL_OPERATIONS.map((op) =>
      h("article", { class: "ab-card" }, h("h4", null, op.title), h("p", { class: "small muted" }, op.detail)))));
  drawDb();

  // ------------------------------------------------------------------ SECTION 6: HOW RECOMMENDATIONS WORK
  let activeStage = 1;
  const stageBar = h("div", { class: "ab-stages" });
  const stageDetail = h("div", { class: "ab-inspector" });

  function drawStages() {
    const st = PIPELINE_STAGES.find((s) => s.step === activeStage) || PIPELINE_STAGES[0];
    stageBar.replaceChildren(...PIPELINE_STAGES.map((s) =>
      h("button", {
        type: "button",
        class: "ab-stage-btn" + (s.step === activeStage ? " is-active" : ""),
        "aria-pressed": String(s.step === activeStage),
        onclick: () => { activeStage = s.step; drawStages(); }
      },
        h("span", { class: "ab-stage-num" }, String(s.step)),
        h("span", { class: "ab-stage-title" }, s.title))));
    stageDetail.replaceChildren(
      h("div", { class: "ab-insp-head" },
        h("span", { class: "ab-badge" }, `Stage ${st.step} of ${PIPELINE_STAGES.length}`),
        h("h3", null, st.title)),
      h("p", { class: "small muted" }, h("strong", null, "Component: "), st.actor),
      h("p", null, st.detail));
  }
  drawStages();

  const sampleQuery = "Samsung 5G under 30000 with 8GB RAM";
  const recSec = h("section", { id: "ab-rec", class: "ab-sec" },
    sectionHeader("06 · Recommendation Engine", "From User Requirements to Smart Recommendations",
      "Explore every stage of TEQZO's deterministic recommendation pipeline and zero-hallucination scoring model."),
    stageBar,
    stageDetail,
    h("article", { class: "ab-card ab-walkthrough" },
      h("div", { class: "ab-walk-head" },
        h("div", null,
          h("span", { class: "ab-badge" }, "Illustrative Query Walkthrough"),
          h("h3", null, "“Samsung 5G under ₹30,000 with 8GB RAM”")),
        onTryQuery
          ? h("button", { type: "button", class: "btn primary", onclick: () => onTryQuery(sampleQuery) }, "Run this query in Live Search →")
          : null),
      h("div", { class: "ab-walk-grid" },
        h("div", { class: "ab-walk-step" },
          h("strong", null, "1. Extracted Tokens"),
          h("div", { class: "chips" },
            ["Brand: Samsung", "5G: true", "Budget ≤ ₹30,000", "RAM ≥ 8 GB"].map((c) => h("span", { class: "chip" }, c)))),
        h("div", { class: "ab-walk-step" },
          h("strong", null, "2. Core Java SQL Filter"),
          h("code", { class: "ab-inline-code" }, "WHERE c.brand_id IN (:brand0) AND c.has_5g = 1 AND x.price_inr <= :priceMax AND c.ram_gb >= :ramMin")),
        h("div", { class: "ab-walk-step" },
          h("strong", null, "3. Scoring & Zero-Hallucination Rule"),
          h("p", { class: "small muted" },
            "Devices with NULL price, NULL RAM, or unverified 5G are strictly excluded. Remaining matches are scored across 8 weighted dimensions (0–100) using only listed figures.")))));

  // ------------------------------------------------------------------ SECTION 7: OOP IN TEQZO
  const oopSec = h("section", { id: "ab-oop", class: "ab-sec" },
    sectionHeader("07 · Object-Oriented Programming", "Object-Oriented Programming in TEQZO",
      "Core OOP pillars implemented in src/com/teqzo/ — organized for technical evaluation and viva walkthroughs."),
    h("div", { class: "ab-grid-2" }, OOP_CARDS.map((card) =>
      h("article", { class: "ab-card ab-oop-card" },
        h("div", { class: "ab-oop-head" },
          h("h3", null, card.concept),
          h("span", { class: "ab-edition-pill" }, "Java OOP")),
        h("p", null, card.definition),
        h("div", { class: "ab-oop-diagram" }, card.diagram.map((step, i) =>
          h("span", { class: "ab-diag-node" + (i === 0 ? " is-root" : "") }, step))),
        h("p", { class: "small" }, h("strong", null, "Where in TEQZO: "), card.where),
        h("p", { class: "small muted" }, h("strong", null, "Classes / Interfaces: "), h("code", null, card.classes)),
        renderCodeBlock(card.snippet, [], true),
        h("p", { class: "small" }, h("strong", null, "Practical Benefit: "), card.benefit)))));

  // ------------------------------------------------------------------ SECTION 8: DBMS CONCEPTS
  const dbmsSec = h("section", { id: "ab-dbms", class: "ab-sec" },
    sectionHeader("08 · DBMS Engineering", "DBMS Concepts Implemented in TEQZO",
      "Every relational database principle demonstrated directly in database/schema.sql, Python ETL scripts, and Java JDBC repositories."),
    h("div", { class: "ab-grid-3" }, DBMS_CARDS.map((c) =>
      h("article", { class: "ab-card" },
        h("h3", null, c.title),
        h("p", { class: "small muted" }, c.detail),
        h("code", { class: "ab-inline-code" }, c.example)))));

  // ------------------------------------------------------------------ SECTION 9: DATA SOURCES & STATISTICS
  const dataSec = h("section", { id: "ab-data", class: "ab-sec" },
    sectionHeader("09 · Data Sources & Provenance", "Data Sources, Coverage & Honesty Guarantees",
      `Bundled browser export generated on ${meta.generated} (${meta.devices.toLocaleString("en-US")} phones across ${brandCount} brands).`),
    h("div", { class: "ab-grid-2" },
      h("article", { class: "ab-card" },
        h("h3", null, "Bundled Dataset Breakdown (Browser Edition)"),
        h("ul", { class: "ab-list" }, Object.entries(SOURCE_LABELS).map(([k, label]) =>
          h("li", null, `${label}: `, h("strong", null, (by[k] || 0).toLocaleString("en-US")), " phones")))),
      h("article", { class: "ab-card" },
        h("h3", null, "Missing Specs & Currency Rules"),
        h("ul", { class: "ab-list" },
          h("li", null, "Not listed means the source does not state it. TEQZO never fills a gap with a guess."),
          h("li", null, "Prices remain in their original currency (INR, USD, EUR, PKR, CNY, AED) in the web edition."),
          h("li", null, "5G is marked Yes only when explicitly supported by the source dataset."),
          h("li", null, "Compare lists and shortlists stay in your browser's localStorage and never leave your device.")))),
    h("div", { class: "ab-card", style: "margin-top:16px" },
      h("h3", null, "Core Java/MySQL Corpus vs Browser Static Export"),
      h("div", { class: "ab-table-scroll" },
        h("table", { class: "ab-mini-table" },
          h("thead", null, h("tr", null, ["Aspect", "Core Java + MySQL Edition", "Browser Edition (GitHub Pages)"].map((x) => h("th", null, x)))),
          h("tbody", null,
            h("tr", null, h("td", null, "Storage"), h("td", null, "MySQL 8 (tech_finder, 6 tables)"), h("td", null, "Static JSON (devices.json, prices.json, 128 spec buckets)")),
            h("tr", null, h("td", null, "Scale"), h("td", null, "Full GSMArena (~11.5k+) + Flipkart 2026 + Mobiles 2025"), h("td", null, `${meta.devices.toLocaleString("en-US")} exported phones (${meta.specBuckets} spec files)`)),
            h("tr", null, h("td", null, "Query Engine"), h("td", null, "JDBC + NamedSql + DeviceQueryBuilder SQL"), h("td", null, "In-browser JavaScript (logic.js)")),
            h("tr", null, h("td", null, "Recommendation Assistant"), h("td", null, "Rule-based parser or optional LLM + ExplanationGuard"), h("td", null, "100% deterministic rule-based parser (assistant.js)")))))));

  // ------------------------------------------------------------------ SECTION 10: TEAM & PROJECT CREDITS
  const teamSec = h("section", { id: "ab-team", class: "ab-sec" },
    sectionHeader("10 · Team & Credits", "Project Team & Academic Credits",
      "Replace the placeholders below with your team members' names, roles, and faculty mentor details before final submission."),
    h("div", { class: "ab-grid-4" }, TEAM_MEMBERS.map((m) =>
      h("article", { class: "ab-card ab-team-card" },
        h("div", { class: "ab-avatar", "aria-hidden": "true" }, "TZ"),
        h("h3", null, m.name),
        h("p", { class: "ab-team-role" }, m.role),
        h("p", { class: "small muted" }, m.responsibilities)))),
    h("div", { class: "ab-callout", style: "margin-top:16px" },
      h("strong", null, "Academic Info (Placeholder): "),
      h("span", null, "[Department / Institution Name] · Guided by [Mentor / Faculty Name] · [Academic Year] · "),
      h("a", { href: GITHUB_REPO_URL, target: "_blank", rel: "noopener noreferrer" }, "GitHub Repository ↗")));

  return h("div", { class: "ab-page", id: "about-page" },
    jumpBar, introSec, stackSec, archSec, codeSec, dbSec, recSec, oopSec, dbmsSec, dataSec, teamSec);
}
