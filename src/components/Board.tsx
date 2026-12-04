import { Chess, type Square } from "chess.js";

export interface Position {
  /** 8 rows from rank 8 down to rank 1; each cell is e.g. "wN" or null. */
  rows: (string | null)[][];
  lastMove: { from: Square; to: Square } | null;
}

/** Play SAN moves from the start position. Stops quietly at the first move it can't play. */
export function positionAfter(sans: string[]): Position {
  const game = new Chess();
  let lastMove: Position["lastMove"] = null;
  for (const san of sans) {
    try {
      const m = game.move(san);
      lastMove = { from: m.from, to: m.to };
    } catch {
      break;
    }
  }
  return {
    rows: game.board().map((row) => row.map((p) => (p ? `${p.color}${p.type.toUpperCase()}` : null))),
    lastMove,
  };
}

const FILES = "abcdefgh";

/** Static board diagram. Pieces: cburnett set by Colin M.L. Burnett (CC BY-SA 3.0), from Lichess. */
export default function Board({ moves, flip = false, className = "" }: { moves: string[]; flip?: boolean; className?: string }) {
  const { rows, lastMove } = positionAfter(moves);
  const ranks = flip ? [...rows].reverse().map((r) => [...r].reverse()) : rows;
  return (
    <div className={`grid aspect-square w-full grid-cols-8 overflow-hidden rounded-[10px] shadow-[0_18px_40px_rgba(0,0,0,0.35)] ${className}`}>
      {ranks.flatMap((row, r) =>
        row.map((piece, f) => {
          const file = flip ? 7 - f : f;
          const rank = flip ? r + 1 : 8 - r;
          const square = `${FILES[file]}${rank}` as Square;
          const light = (file + rank) % 2 === 0; // file is 0-based, rank 1-based: a1 dark, h1 light
          const moved = lastMove && (lastMove.from === square || lastMove.to === square);
          return (
            <div
              key={square}
              className="relative"
              style={{ background: moved ? (light ? "#f5f682" : "#b9ca43") : light ? "var(--board-light)" : "var(--board-dark)" }}
            >
              {piece && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/pieces/${piece}.svg`} alt="" className="absolute inset-0 h-full w-full" draggable={false} />
              )}
            </div>
          );
        }),
      )}
    </div>
  );
}
