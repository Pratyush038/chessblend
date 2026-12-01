// How long does fetching take for different windows / caps?
import { fetchPlayer } from "../src/lib/fetch";
async function main() {
  const cases: [string, "chesscom" | "lichess", number, number][] = [
    ["prats_3", "chesscom", 90, 1500], ["prats_3", "chesscom", 365, 1500], ["prats_3", "chesscom", 365, 5000],
    ["cubestar1", "chesscom", 90, 1500], ["cubestar1", "chesscom", 365, 1500],
    ["cubestar1", "lichess", 90, 500], ["cubestar1", "lichess", 365, 500],
  ];
  for (const [username, platform, windowDays, maxGames] of cases) {
    const t = Date.now();
    const { games } = await fetchPlayer({ platform, username }, { windowDays, maxGames });
    console.log(`${platform.padEnd(8)} ${username.padEnd(10)} ${String(windowDays).padStart(3)}d cap ${String(maxGames).padStart(4)}: ${String(games.length).padStart(4)} games in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
}
main();
