// Exercise the same public requests the browser makes after deployment.
import assert from "node:assert/strict";
const base = new URL(process.argv[2]);
const page = await fetch(base);
assert.equal(page.status, 200);
assert.match(await page.text(), /<title>Giveaway Studio/);
async function post(path, data) {
  const response = await fetch(new URL(path, base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal(response.status, 200, path + " failed");
  return response.json();
}
const position = { fen: "8/8/8/2p5/8/3P4/8/8 w - - 0 1" };
const analysis = await post("/hint", position);
assert.equal(analysis.best, "d3d4");
const reply = await post("/bot", {
  ...position,
  moves: [analysis.best],
  level: 5,
});
assert.equal(reply.best, "c5d4");
assert.equal(
  (await post("/state", { ...position, moves: [analysis.best, reply.best] }))
    .result,
  "white wins",
);
console.log(
  "Passed: page loads, analysis finds the sacrifice, full-strength bot replies, and White wins.",
);
