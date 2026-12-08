import assert from "node:assert/strict";
import { api, handler, dispatch } from "./handler.mjs";
import { inspect } from "./game.mjs";
assert.equal(inspect({}).legal.length, 20);
assert.deepEqual(inspect({ moves: ["e2e3", "b7b5"] }).legal, ["f1b5"]);
for (const [fen, moves] of [
  ["8/8/8/2p5/8/3P4/8/8 w - - 0 1", ["d3d4", "c5d4"]],
  ["8/8/8/8/2p5/8/3K4/8 w - - 0 1", ["d2d3", "c4d3"]],
])
  assert.equal(inspect({ fen, moves }).result, "white wins");
assert(inspect({ fen: "8/P7/8/8/8/7p/8/8 w - - 0 1" }).legal.includes("a7a8k"));
assert.deepEqual(inspect({ fen: "8/8/8/3pP3/8/8/8/8 w - d6 0 1" }).legal, [
  "e5d6",
]);
assert.throws(() => inspect({ moves: ["e2e5"] }));
assert.equal(
  inspect({ fen: "8/p7/P7/8/8/8/8/8 w - - 0 1" }).result,
  "white wins",
);
assert.equal(
  inspect({
    moves: ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"],
  }).result,
  "Draw by repetition",
);
assert.equal(
  inspect({ fen: "8/8/8/2k5/8/3K4/8/8 w - - 100 80" }).result,
  "Draw by fifty-move rule",
);
assert.equal(inspect({ moves: ["e2e3", "h7h5"] }).mustCapture, true);
assert.deepEqual(inspect({ moves: ["e2e3", "h7h5", "d1h5"] }).legal, ["h8h5"]);
assert.equal(
  (
    await handler({
      requestContext: { http: { method: "POST" } },
      rawPath: "/state",
      body: "{}",
    })
  ).statusCode,
  200,
);
assert.equal((await dispatch("POST", "/state", "{")).statusCode, 400);
assert.equal((await dispatch("GET", "/state")).statusCode, 405);
assert.equal((await dispatch("GET", "/missing")).statusCode, 404);
assert.equal((await dispatch("POST", "/bot", '{"level":9}')).statusCode, 400);
assert.equal(
  (await dispatch("GET", "/", null, async () => "<html>")).body,
  "<html>",
);
const answer = await api("/hint", {});
assert.equal(answer.lines.length, 3);
assert.equal(new Set(answer.lines.map((l) => l.uci)).size, 3);
assert.equal(new Set(answer.lines.map((l) => l.depth)).size, 1);
for (let level = 0; level < 6; level++)
  assert(inspect({}).legal.includes((await api("/bot", { level })).best));

const testFen = "8/8/8/2p5/8/8/3P4/8 w - - 0 1";
const pgn =
  '[Variant "Antichess"]\n[FEN "' +
  testFen +
  '"]\n\n1. d3 {try} (1. d4 cxd4) c4 2. dxc4 *';
assert.deepEqual(await api("/import", { pgn }), {
  fen: testFen,
  moves: ["d2d3", "c5c4", "d3c4"],
});
assert.equal(
  (
    await dispatch(
      "POST",
      "/import",
      JSON.stringify({ pgn: '[Variant "Atomic"]\n\n1. e4 *' }),
    )
  ).statusCode,
  400,
);
const missed = await api("/decision", {
  fen: testFen,
  moves: [],
  played: "d2d3",
});
assert.equal(missed.kind, "opportunity");
assert.equal(missed.best.uci, "d2d4");
assert.equal(
  inspect({ fen: testFen, moves: missed.best.pv }).result,
  "white wins",
);
assert.equal(
  (
    await api("/decision", {
      fen: testFen,
      moves: ["d2d3", "c5c4"],
      played: "d3c4",
    })
  ).kind,
  "forced",
);
console.log(
  "Rules, guided traps, three candidate lines and six bot strengths passed.",
);
process.exit(0);
