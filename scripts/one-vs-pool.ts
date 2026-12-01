// Blend one player against every cached reference player: is their score distribution sane?
import fs from "node:fs";
import path from "node:path";
import ref from "../src/lib/reference.json";
import { fetchPlayer } from "../src/lib/fetch";
import { displayScore, categorySimilarity, percentile, rawScore, Reference } from "../src/lib/score";
import { buildProfile } from "../src/lib/traits";
async function main() {
  const [platform, username] = (process.argv[2] ?? "chesscom:prats_3").split(":") as ["chesscom" | "lichess", string];
  const me = await fetchPlayer({ platform, username });
  const mine = buildProfile(me.games, me.info);
  const dir = path.join(__dirname, "data", "players");
  const scores = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))
    .filter((p) => p.games.length >= 30 && p.info.username.toLowerCase() !== username.toLowerCase())
    .map((p) => displayScore(percentile(rawScore(categorySimilarity(mine, buildProfile(p.games, p.info), ref as Reference)), (ref as Reference).rawQuantiles)))
    .sort((a, b) => a - b);
  const q = (x: number) => scores[Math.floor(x * (scores.length - 1))];
  console.log(`${username} vs ${scores.length} reference players: min ${q(0)} p25 ${q(0.25)} median ${q(0.5)} p75 ${q(0.75)} max ${q(1)}`);
}
main();
