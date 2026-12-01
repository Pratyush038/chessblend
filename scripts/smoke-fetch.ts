import { fetchPlayer } from "../src/lib/fetch";
async function main() {
  for (const ref of [{ platform: "chesscom", username: "prats_3" }, { platform: "lichess", username: "EricRosen" }] as const) {
    const t = Date.now();
    const { info, games } = await fetchPlayer(ref);
    const g = games[0];
    console.log(ref.platform, info, games.length, "games in", Date.now() - t, "ms");
    console.log({ ...g, moves: g.moves.slice(0, 8), clocks: g.clocks?.slice(0, 8), nMoves: g.moves.length, nClocks: g.clocks?.length });
    console.log("with clocks:", games.filter((x) => x.clocks).length, "| openings:", [...new Set(games.map((x) => x.opening))].slice(0, 6));
  }
}
main();
