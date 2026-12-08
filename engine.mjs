import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { notation } from "./game.mjs";
const require = createRequire(import.meta.url);
const stockfish = require("fairy-stockfish-nnue.wasm/stockfish.js");
let ready,
  queue = Promise.resolve();
async function search(state, root, moves, level, analysis, options = {}) {
  if (!ready)
    ready = stockfish({
      wasmBinary: readFileSync(
        require.resolve("fairy-stockfish-nnue.wasm/stockfish.wasm"),
      ),
    });
  const engine = await ready;
  return new Promise((resolve, reject) => {
    let depth = -1;
    let batch = new Map();
    let complete = [];
    const count = Math.min(
      analysis ? 3 : 1,
      options.choices?.length ?? state.legal.length,
    );
    function listen(s) {
      const i = s.match(
        /info depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/,
      );
      if (i) {
        const currentDepth = Number(i[1]);
        if (currentDepth !== depth) {
          batch = new Map();
          depth = currentDepth;
        }
        const pv = i[5].trim().split(/\s+/);
        batch.set(Number(i[2]), {
          depth,
          score: i[3] === "mate" ? "#" + i[4] : (Number(i[4]) / 100).toFixed(2),
          uci: pv[0],
          pv: pv.slice(0, 12),
          line: notation(state.fen, pv.slice(0, 8)),
        });
        if (batch.size === count)
          complete = Array.from({ length: count }, (_, n) => batch.get(n + 1));
      }
      if (s.startsWith("bestmove ")) {
        engine.removeMessageListener(listen);
        const best = s.split(" ")[1];
        if (!state.legal.includes(best))
          return reject(Error("Engine returned an illegal move"));
        const lines = complete.length ? complete : [...batch.values()];
        if (analysis && !lines.length)
          lines.push({
            uci: best,
            pv: [best],
            line: notation(state.fen, [best]),
            depth: 0,
            score: "Unscored",
          });
        resolve({ best, lines });
      }
    }
    engine.addMessageListener(listen);
    for (const cmd of [
      "ucinewgame",
      "setoption name UCI_Variant value antichess",
      "setoption name Use NNUE value false",
      "setoption name MultiPV value " + (analysis ? 3 : 1),
      "setoption name Skill Level value " + [-20, -12, -4, 5, 13, 20][level],
      "position fen " +
        root +
        (moves.length ? " moves " + moves.join(" ") : ""),
      "go movetime " +
        (options.ms ?? [50, 90, 200, 400, 850, 2300][level]) +
        (options.choices ? " searchmoves " + options.choices.join(" ") : ""),
    ])
      engine.postMessage(cmd);
  });
}
export function analyse(...args) {
  const task = queue.then(() => search(...args));
  queue = task.catch(() => {});
  return task;
}
