import { parsePgn } from "chessops/pgn";
import { parseSan } from "chessops/san";
import { makeUci } from "chessops/util";
import { makeFen } from "chessops/fen";
import { read, start, inspect } from "./game.mjs";
import { analyse } from "./engine.mjs";

export function importGame(text) {
  if (typeof text !== "string" || text.length > 18000)
    throw Error("Paste one game under 18,000 characters.");
  const games = parsePgn(text.trim());
  if (games.length !== 1) throw Error("Paste one PGN game at a time.");
  const game = games[0],
    variant = game.headers.get("Variant");
  if (variant && !/^(antichess|giveaway|suicide|losing chess)$/i.test(variant))
    throw Error("This PGN specifies another chess variant.");
  const pos = read(game.headers.get("FEN") || start),
    fen = makeFen(pos.toSetup()),
    moves = [];
  for (const { san } of game.moves.mainline()) {
    const m = parseSan(pos, san);
    if (!m)
      throw Error(
        "Illegal antichess move at ply " + (moves.length + 1) + ": " + san,
      );
    moves.push(makeUci(m));
    pos.play(m);
  }
  if (!moves.length) throw Error("The PGN contains no playable moves.");
  inspect({ fen, moves });
  return { fen, moves };
}
function value(line) {
  if (!line || line.score === "Unscored") return NaN;
  if (line.score.startsWith("#"))
    return Number(line.score.slice(1)) > 0 ? 10000 : -10000;
  return Number(line.score);
}
export async function reviewDecision(state, root, moves, played) {
  if (!state.legal.includes(played)) throw Error("Invalid played move.");
  if (state.legal.length === 1) return { kind: "forced" };
  const search = (ms, choices) =>
    analyse(state, root, moves, 5, true, { ms, choices });
  const quick = await search(260);
  const first = quick.lines[0];
  if (!first || first.uci === played) return { kind: "ok" };
  // Repeat the unrestricted search before comparing both moves at equal depth.
  const verified = await search(1300);
  if (verified.lines[0]?.uci !== first.uci) return { kind: "unclear" };
  const pair = await search(900, [first.uci, played]);
  const best = pair.lines.find((l) => l.uci === first.uci),
    actual = pair.lines.find((l) => l.uci === played);
  if (!actual || !best || best.depth !== actual.depth)
    return { kind: "unclear" };
  const loss = value(best) - value(actual);
  if (!(loss >= 1.5)) return { kind: "ok" };
  return { kind: "opportunity", best, actual, loss };
}
