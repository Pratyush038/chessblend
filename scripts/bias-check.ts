// Does the blend score mostly reflect platform or rating gap? (uses cached calibration data)
import fs from "node:fs";
import path from "node:path";
import ref from "../src/lib/reference.json";
import { categorySimilarity, percentile, rawScore, Reference } from "../src/lib/score";
import { buildProfile } from "../src/lib/traits";
const dir = path.join(__dirname, "data", "players");
const ps = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).filter((p) => p.games.length >= 30)
  .map((p) => ({ plat: p.ref.platform, rating: [...p.games.map((g: { myRating: number }) => g.myRating)].sort((a, b) => a - b)[Math.floor(p.games.length / 2)], prof: buildProfile(p.games, p.info) }));
const groups: Record<string, number[]> = {};
const add = (k: string, v: number) => (groups[k] ??= []).push(v);
for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
  const pct = percentile(rawScore(categorySimilarity(ps[i].prof, ps[j].prof, ref as Reference)), (ref as Reference).rawQuantiles);
  add(ps[i].plat === ps[j].plat ? "same platform" : "cross platform", pct);
  const d = Math.abs(ps[i].rating - ps[j].rating);
  add(d < 200 ? "rating gap <200" : d < 600 ? "rating gap 200-600" : "rating gap 600+", pct);
}
for (const [k, v] of Object.entries(groups)) console.log(k.padEnd(20), "mean percentile", (v.reduce((a, b) => a + b, 0) / v.length * 100).toFixed(1), " n=", v.length);
