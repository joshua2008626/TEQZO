import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadDevices } from "../js/logic.js";
import { runTool, converse, converseGemini } from "../api/assistant.js";

const devices = loadDevices(JSON.parse(readFileSync(new URL("../data/devices.json", import.meta.url))));
const data = { devices, byId: new Map(devices.map((d) => [d.id, d])) };

test("search never matches unknown values and clamps limit", () => {
  const out = runTool(data, "search_phones", { batteryMin: 1, limit: 999 });
  assert.ok(out.phones.length <= 8);
  assert.ok(out.phones.every((p) => p.batteryMah != null));
});
test("bad arguments return an error instead of throwing", () => {
  assert.ok(runTool(data, "search_phones", { priceMax: "abc" }).error);
  assert.ok(runTool(data, "compare_phones", { ids: ["x"] }).error);
  assert.ok(runTool(data, "nope", {}).error);
  assert.ok(runTool(data, "get_phone", null).error);
});
test("tool loop answers tool_use then text, and stays bounded", async () => {
  let n = 0;
  const call = async (messages) => (++n === 1
    ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "search_phones", input: { q: "iphone 15", limit: 2 } }] }
    : { stop_reason: "end_turn", content: [{ type: "text", text: "Try the iPhone 15." }] });
  const r = await converse(data, [{ role: "user", content: "hi" }], "k", call);
  assert.equal(r.text, "Try the iPhone 15.");
  assert.ok(r.phones.length > 0);
  let m = 0;
  const loop = async () => (m++, { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t", name: "get_phone", input: { id: "nope" } }] });
  const r2 = await converse(data, [{ role: "user", content: "x" }], "k", loop);
  assert.equal(m, 4);
  assert.match(r2.text, /narrower/);
});
test("gemini loop: functionCall is answered with a functionResponse, parts echoed, phones collected", async () => {
  const sent = [];
  let n = 0;
  const call = async (contents) => {
    sent.push(JSON.parse(JSON.stringify(contents)));
    return ++n === 1
      ? { candidates: [{ content: { role: "model", parts: [{ functionCall: { id: "c1", name: "search_phones", args: { q: "iphone 15", limit: 2 } }, thoughtSignature: "sig" }] } }] }
      : { candidates: [{ content: { role: "model", parts: [{ text: "Try the iPhone 15." }] } }] };
  };
  const r = await converseGemini(data, [{ role: "user", content: "hi" }, ], "k", call);
  assert.equal(r.text, "Try the iPhone 15.");
  assert.ok(r.phones.length > 0);
  const second = sent[1];
  assert.equal(second[1].role, "model");
  assert.equal(second[1].parts[0].thoughtSignature, "sig");
  assert.equal(second[2].role, "user");
  assert.equal(second[2].parts[0].functionResponse.id, "c1");
  assert.equal(second[2].parts[0].functionResponse.name, "search_phones");
});
test("gemini loop is bounded and survives an empty reply", async () => {
  let m = 0;
  const loop = async () => (m++, { candidates: [{ content: { parts: [{ functionCall: { name: "get_phone", args: { id: "nope" } } }] } }] });
  const r = await converseGemini(data, [{ role: "user", content: "x" }], "k", loop);
  assert.equal(m, 4);
  assert.match(r.text, /narrower/);
  const r2 = await converseGemini(data, [{ role: "user", content: "x" }], "k", async () => ({ candidates: [] }));
  assert.match(r2.text, /could not produce/);
});