// Vercel serverless function: the AI assistant. The key lives ONLY in a Vercel environment variable
// (GEMINI_API_KEY for the free Google option, or ANTHROPIC_API_KEY); the browser never sees it. Claude can only look phones up through the tools
// below (they run on this site's own data), so it cannot invent specs.
import { readFile } from "node:fs/promises";
import { loadDevices, filterDevices, sortDevices, compareTable, fullName, SORTS } from "../js/logic.js";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
const MAX_STEPS = 4;
const MAX_MESSAGES = 12;
const MAX_CHARS = 1000;
const RATE_LIMIT = 15; // requests per minute per client (best effort: memory is per server instance)

const SYSTEM =
  "You are TEQZO's phone-finding assistant. Help people choose and compare phones using ONLY data returned by your tools. " +
  "Never invent or recall specs or prices from memory: if a value is null, say it is not listed. Prices are in the currency " +
  "shown (mostly INR); never convert currencies. Call tools to look things up, then answer briefly (under 120 words), naming " +
  "phones exactly as the tools return them, with one short reason per recommendation. If asked about something other than " +
  "phones, say you only help with phones.";

const num = (d) => ({ type: "number", description: d });
const TOOLS = [
  { name: "search_phones", description: "Search the phone dataset. Phones with an unknown value never match a filter on that value.",
    input_schema: { type: "object", properties: {
      q: { type: "string", description: "name, brand or chipset text" }, brands: { type: "array", items: { type: "string" } },
      priceMax: num("INR"), priceMin: num("INR"), ramMin: num("GB"), storageMin: num("GB"), batteryMin: num("mAh"),
      wiredMin: num("W"), displayMin: num("inches"), displayMax: num("inches"), refreshMin: num("Hz"), mainCamMin: num("MP"),
      weightMax: num("g"), yearFrom: { type: "integer" }, has5g: { type: "boolean" }, nfc: { type: "boolean" }, wireless: { type: "boolean" },
      os: { type: "string" }, chipset: { type: "string" }, sort: { type: "string", enum: Object.keys(SORTS) },
      limit: { type: "integer", minimum: 1, maximum: 8 } } } },
  { name: "get_phone", description: "One phone's details by id.", input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "compare_phones", description: "Compare 2-4 phones by id; returns each row with the leading phone.",
    input_schema: { type: "object", properties: { ids: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 } }, required: ["ids"] } },
];
const FILTER_KEYS = ["q", "brands", "priceMax", "priceMin", "ramMin", "storageMin", "batteryMin", "wiredMin", "displayMin", "displayMax",
  "refreshMin", "mainCamMin", "weightMax", "yearFrom", "has5g", "nfc", "wireless", "os", "chipset"];

const brief = (d) => ({ id: d.id, name: fullName(d), year: d.year, priceInr: d.priceInr, priceUsd: d.priceUsd, ramGb: d.ram, storageGb: d.storage,
  batteryMah: d.battery, wiredW: d.wired, wirelessCharging: d.wireless, displayIn: d.display, refreshHz: d.refresh, os: d.os,
  chipset: d.chipset, mainCamMp: d.mainCam, selfieCamMp: d.selfieCam, weightG: d.weight, has5g: d.has5g, nfc: d.nfc });

let cache = null; // { devices, byId } kept between calls on a warm instance
async function dataset(req) {
  if (cache) return cache;
  let payload = null;
  try { // preferred: the file is bundled with the function (see vercel.json), so no network and no site protection involved
    payload = JSON.parse(await readFile(new URL("../data/devices.json", import.meta.url), "utf8"));
  } catch { /* fall back to fetching it from the site */ }
  if (!payload) {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const url = `${proto}://${req.headers.host}/data/devices.json`;
    const r = await fetch(url);
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.includes("json")) throw new Error(`dataset ${r.status} ${type} (${url})`);
    payload = await r.json();
  }
  const devices = loadDevices(payload);
  cache = { devices, byId: new Map(devices.map((d) => [d.id, d])) };
  return cache;
}

export function runTool(data, name, args) {
  args = args && typeof args === "object" ? args : {};
  try {
    if (name === "search_phones") {
      const f = {};
      for (const k of FILTER_KEYS) if (args[k] !== undefined && args[k] !== null && args[k] !== "" && !(Array.isArray(args[k]) && !args[k].length)) f[k] = args[k];
      for (const k of ["priceMax", "priceMin", "ramMin", "storageMin", "batteryMin", "wiredMin", "displayMin", "displayMax", "refreshMin", "mainCamMin", "weightMax", "yearFrom"])
        if (k in f && !Number.isFinite(Number(f[k]))) return { error: `${k} must be a number` }; else if (k in f) f[k] = Number(f[k]);
      const found = sortDevices(filterDevices(data.devices, f), SORTS[args.sort] ? args.sort : "relevance", f.q);
      const limit = Math.min(Math.max(parseInt(args.limit, 10) || 6, 1), 8);
      return { totalMatches: found.length, phones: found.slice(0, limit).map(brief) };
    }
    if (name === "get_phone") { const d = data.byId.get(String(args.id)); return d ? brief(d) : { error: "unknown phone id" }; }
    if (name === "compare_phones") {
      const ds = (Array.isArray(args.ids) ? args.ids : []).slice(0, 4).map((i) => data.byId.get(String(i)));
      if (ds.length < 2 || ds.some((d) => !d)) return { error: "need 2-4 valid phone ids" };
      return { phones: ds.map(brief), rows: compareTable(ds).map((r) => ({ label: r.label, values: r.cells.map((c) => c.text), leaders: r.leaders.map((i) => ds[i].id) })) };
    }
  } catch (e) { return { error: "bad arguments" }; }
  return { error: "unknown tool" };
}

async function callClaude(messages, key) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: 700, system: SYSTEM, tools: TOOLS, messages }),
  });
  if (!r.ok) throw new Error("upstream " + r.status);
  return r.json();
}

export async function converse(data, history, key, call = callClaude) {
  const messages = history.map((m) => ({ role: m.role, content: m.content }));
  const seen = [];
  for (let step = 0; step < MAX_STEPS; step++) {
    const resp = await call(messages, key);
    const blocks = resp.content || [];
    const uses = blocks.filter((b) => b.type === "tool_use");
    if (resp.stop_reason !== "tool_use" || !uses.length) {
      const text = blocks.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      return { text: text || "Sorry, I could not produce an answer.", phones: seen.slice(0, 6) };
    }
    messages.push({ role: "assistant", content: blocks });
    messages.push({ role: "user", content: uses.map((u) => {
      const out = runTool(data, u.name, u.input);
      for (const p of out.phones || []) if (!seen.includes(p.id)) seen.push(p.id);
      if (out.id && !seen.includes(out.id)) seen.push(out.id);
      return { type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) };
    }) });
  }
  return { text: "That needed too many lookups. Try a narrower question.", phones: seen.slice(0, 6) };
}

// ---- Free option: Google Gemini (free key from Google AI Studio). Same tools, same safety rules.
// Model names change over time, so we try GEMINI_MODEL first, then a few Flash models, and remember the one that works.
const GEMINI_MODELS = [...new Set([process.env.GEMINI_MODEL, "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"].filter(Boolean))];
let goodModel = null;

async function callGemini(contents, key) {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents,
    tools: [{ functionDeclarations: TOOLS.map((t) => ({ name: t.name, description: t.description, parameters: t.input_schema })) }],
    generationConfig: { maxOutputTokens: 800 },
  });
  const order = goodModel ? [goodModel] : GEMINI_MODELS;
  let last = "";
  for (const model of order) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body });
    if (r.ok) { goodModel = model; return r.json(); }
    last = `${model}: gemini ${r.status} ${(await r.text()).replace(/\s+/g, " ").slice(0, 200)}`;
    console.error("gemini model failed:", last);
    if (![404, 403, 429].includes(r.status)) break; // other errors (400 bad key/request) won't be fixed by another model
    if (goodModel) goodModel = null; // the remembered model stopped working: search again next time
  }
  throw new Error(last);
}

export async function converseGemini(data, history, key, call = callGemini) {
  const contents = history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const seen = [];
  for (let step = 0; step < MAX_STEPS; step++) {
    const resp = await call(contents, key);
    const content = resp.candidates && resp.candidates[0] && resp.candidates[0].content;
    const parts = (content && content.parts) || [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const text = parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("").trim();
      return { text: text || "Sorry, I could not produce an answer.", phones: seen.slice(0, 6) };
    }
    contents.push({ role: "model", parts }); // echoed unchanged (keeps thought signatures)
    contents.push({ role: "user", parts: calls.map((p) => {
      const fc = p.functionCall;
      const out = runTool(data, fc.name, fc.args);
      for (const ph of out.phones || []) if (!seen.includes(ph.id)) seen.push(ph.id);
      if (out.id && !seen.includes(out.id)) seen.push(out.id);
      const fr = { name: fc.name, response: { result: out } };
      if (fc.id) fr.id = fc.id;
      return { functionResponse: fr };
    }) });
  }
  return { text: "That needed too many lookups. Try a narrower question.", phones: seen.slice(0, 6) };
}

const hits = new Map();
function allowed(ip) {
  const now = Date.now();
  const q = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (q.length >= RATE_LIMIT) { hits.set(ip, q); return false; }
  q.push(now); hits.set(ip, q);
  if (hits.size > 5000) hits.clear();
  return true;
}

export default async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(obj)); };
  if (req.method !== "POST") return send(405, { error: "method_not_allowed" });
  const geminiKey = process.env.GEMINI_API_KEY;
  const key = geminiKey || process.env.ANTHROPIC_API_KEY;
  if (!key) return send(503, { error: "llm_not_configured" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!allowed(ip)) return send(429, { error: "rate_limited" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  const msgs = body && body.messages;
  const ok = Array.isArray(msgs) && msgs.length >= 1 && msgs.length <= MAX_MESSAGES &&
    msgs.every((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string") &&
    msgs[0].role === "user" && msgs[msgs.length - 1].role === "user";
  if (!ok) return send(400, { error: "bad_request" });
  try {
    const data = await dataset(req);
    const clean = msgs.map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
    const out = geminiKey ? await converseGemini(data, clean, key) : await converse(data, clean, key);
    return send(200, out);
  } catch (e) {
    console.error("assistant failed:", e && e.message); // visible in Vercel Logs; never contains the key
    return send(502, { error: "llm_unavailable" });
  }
}