import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadDevices } from "../js/logic.js";
import { runTool, converse } from "../api/assistant.js";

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