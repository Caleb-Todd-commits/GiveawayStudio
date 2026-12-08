import { Antichess } from "chessops/variant";
import { parseFen, makeFen } from "chessops/fen";
import { parseUci, makeUci, makeSquare } from "chessops/util";
import { makeSan } from "chessops/san";
export const start = makeFen(Antichess.default().toSetup());
export function read(fen = start) {
  const setup = parseFen(fen).unwrap();
  if (setup.castlingRights.nonEmpty())
    setup.castlingRights = setup.castlingRights.diff(setup.castlingRights);
  return Antichess.fromSetup(setup).unwrap();
}
export function inspect({ fen = start, moves = [] }) {
  if (
    typeof fen !== "string" ||
    fen.length > 150 ||
    !Array.isArray(moves) ||
    moves.length > 1500
  )
    throw Error("Invalid position history");
  const pos = read(fen),
    log = [],
    seen = new Map();
  let result;
  function status() {
    const key = makeFen(pos.toSetup()).split(" ").slice(0, 4).join(" ");
    seen.set(key, (seen.get(key) || 0) + 1);
    const end = pos.outcome();
    result = end
      ? end.winner
        ? end.winner + " wins"
        : "Draw"
      : seen.get(key) >= 3
        ? "Draw by repetition"
        : pos.halfmoves >= 100
          ? "Draw by fifty-move rule"
          : "";
  }
  status();
  for (const u of moves) {
    const m = parseUci(u);
    if (result || !m || !pos.isLegal(m)) throw Error("Illegal move");
    log.push(makeSan(pos, m));
    pos.play(m);
    status();
  }
  const legal = [];
  if (!result)
    for (const [from, dests] of pos.allDests())
      for (const to of dests) {
        const promotes =
          pos.board.get(from).role === "pawn" && (to < 8 || to >= 56);
        for (const promotion of promotes
          ? ["queen", "rook", "bishop", "knight", "king"]
          : [undefined])
          legal.push(makeUci({ from, to, promotion }));
      }
  const board = {};
  for (const [sq, p] of pos.board) board[makeSquare(sq)] = p;
  return {
    fen: makeFen(pos.toSetup()),
    turn: pos.turn,
    legal,
    result,
    log,
    board,
    mustCapture: !result && pos.ctx().mustCapture,
  };
}
export function notation(fen, line) {
  const p = read(fen),
    out = [];
  for (const u of line) {
    const m = parseUci(u);
    if (!m || !p.isLegal(m)) break;
    out.push(makeSan(p, m));
    p.play(m);
  }
  return out.join(" ");
}
