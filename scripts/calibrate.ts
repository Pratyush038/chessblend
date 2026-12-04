/**
 * Builds src/lib/reference.json: population stats for each habit and the distribution of
 * raw blend scores across random pairs, so a displayed score means "better than X% of pairs".
 *
 *   npx tsx scripts/calibrate.ts          # fetch pool (cached in scripts/data) + calibrate
 *   npx tsx scripts/calibrate.ts --offline # recompute from cached profiles only
 *
 * Also prints a signal check: two halves of the same player's games should blend far
 * above random pairs. If they don't, the score is noise.
 */
import fs from "node:fs";
import path from "node:path";
import { fetchPlayer } from "../src/lib/fetch";
import { getJson, USER_AGENT } from "../src/lib/fetch/http";
import { CATEGORIES, Category, categorySimilarity, percentile, rawScore, Reference } from "../src/lib/score";
import { buildProfile, Profile, SCALAR_KEYS } from "../src/lib/traits";
import { Game, PlayerRef } from "../src/lib/types";

const DATA = path.join(__dirname, "data");
const OUT = path.join(__dirname, "..", "src", "lib", "reference.json");
const MIN_GAMES = 30;

const CC_SEEDS = ["prats_3", "hikaru", "GothamChess", "AnnaCramling"];
const CC_BUCKETS = [0, 800, 1200, 1600, 2000, 9999];
const CC_PER_BUCKET = 24;
const LI_SEEDS = ["EricRosen", "thibault", "german11"];
const LI_BUCKETS = [0, 1400, 1800, 2200, 9999];
const LI_PER_BUCKET = 12;


let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const shuffle = <T,>(xs: T[]) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

async function chessComOpponents(user: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const list = await getJson<{ archives: string[] }>(`https://api.chess.com/pub/player/${user.toLowerCase()}/games/archives`);
  for (const url of (list?.archives ?? []).slice(-2)) {
    const data = await getJson<{ games: { rules: string; white: { username: string; rating: number }; black: { username: string; rating: number } }[] }>(url);
    for (const g of data?.games ?? []) {
      if (g.rules !== "chess") continue;
      for (const s of [g.white, g.black]) if (s.username.toLowerCase() !== user.toLowerCase()) out.set(s.username, s.rating);
    }
  }
  return out;
}

async function lichessOpponents(user: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const res = await fetch(`https://lichess.org/api/games/user/${user}?max=300&moves=false`, {
    headers: { Accept: "application/x-ndjson", "User-Agent": USER_AGENT },
  });
  if (!res.ok) return out; // missing or closed seed account: just skip it
  for (const line of (await res.text()).split("\n")) {
    if (!line.trim()) continue;
    const g = JSON.parse(line);
    for (const c of ["white", "black"]) {
      const p = g.players[c];
      if (p.user && p.user.id !== user.toLowerCase()) out.set(p.user.name, p.rating);
    }
  }
  return out;
}

function pickByBucket(pool: Map<string, number>, buckets: number[], perBucket: number): string[] {
  const picked: string[] = [];
  for (let i = 0; i < buckets.length - 1; i++) {
    const inBucket = [...pool].filter(([, r]) => r >= buckets[i] && r < buckets[i + 1]).map(([u]) => u);
    picked.push(...shuffle(inBucket).slice(0, perBucket));
  }
  return picked;
}

async function buildPool(): Promise<PlayerRef[]> {
  const cached = path.join(DATA, "pool.json");
  if (fs.existsSync(cached)) return JSON.parse(fs.readFileSync(cached, "utf8"));

  const cc = new Map<string, number>();
  for (const s of CC_SEEDS) for (const [u, r] of await chessComOpponents(s)) cc.set(u, r);
  // Low-rated players rarely face the seeds; snowball from the lowest-rated opponents found.
  const lowest = [...cc].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([u]) => u);
  for (const s of lowest) for (const [u, r] of await chessComOpponents(s)) cc.set(u, r);

  const li = new Map<string, number>();
  for (const s of LI_SEEDS) for (const [u, r] of await lichessOpponents(s)) li.set(u, r);
  const liLowest = [...li].sort((a, b) => a[1] - b[1]).slice(0, 2).map(([u]) => u);
  for (const s of liLowest) for (const [u, r] of await lichessOpponents(s)) li.set(u, r);

  const pool: PlayerRef[] = [
    ...pickByBucket(cc, CC_BUCKETS, CC_PER_BUCKET).map((username) => ({ platform: "chesscom" as const, username })),
    ...pickByBucket(li, LI_BUCKETS, LI_PER_BUCKET).map((username) => ({ platform: "lichess" as const, username })),
  ];
  fs.writeFileSync(cached, JSON.stringify(pool, null, 1));
  console.log(`pool: ${pool.length} players (Chess.com candidates ${cc.size}, Lichess ${li.size})`);
  return pool;
}

interface Cached { ref: PlayerRef; info: Parameters<typeof buildProfile>[1]; games: Game[] }

async function loadPlayers(pool: PlayerRef[], offline: boolean): Promise<Cached[]> {
  const dir = path.join(DATA, "players");
  fs.mkdirSync(dir, { recursive: true });
  const out: Cached[] = [];
  for (const [i, ref] of pool.entries()) {
    const file = path.join(dir, `${ref.platform}_${ref.username.toLowerCase()}.json`);
    if (fs.existsSync(file)) {
      out.push(JSON.parse(fs.readFileSync(file, "utf8")));
      continue;
    }
    if (offline) continue;
    try {
      const { info, games } = await fetchPlayer(ref); // same window and caps as the app
      const entry = { ref, info, games };
      fs.writeFileSync(file, JSON.stringify(entry));
      out.push(entry);
      console.log(`[${i + 1}/${pool.length}] ${ref.platform} ${ref.username}: ${games.length} games`);
    } catch (e) {
      console.log(`[${i + 1}/${pool.length}] ${ref.platform} ${ref.username}: skipped (${(e as Error).message})`);
    }
  }
  return out;
}

function quantiles(xs: number[]): number[] {
  const s = [...xs].sort((a, b) => a - b);
  return Array.from({ length: 101 }, (_, i) => s[Math.min(s.length - 1, Math.round((i / 100) * (s.length - 1)))]);
}

async function main() {
  const offline = process.argv.includes("--offline");
  fs.mkdirSync(DATA, { recursive: true });
  const pool = await buildPool();
  const players = (await loadPlayers(pool, offline)).filter((p) => p.games.length >= MIN_GAMES);
  const profiles: Profile[] = players.map((p) => buildProfile(p.games, p.info));
  console.log(`\nprofiles with >= ${MIN_GAMES} games: ${profiles.length} ` +
    `(Chess.com ${players.filter((p) => p.ref.platform === "chesscom").length}, Lichess ${players.filter((p) => p.ref.platform === "lichess").length})`);

  // 1) Population stats per scalar habit.
  const scalars = {} as Reference["scalars"];
  for (const k of SCALAR_KEYS) {
    const xs = profiles.map((p) => p.scalars[k]);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const std = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length) || 1e-6;
    scalars[k] = { mean, std };
  }
  // Per-habit percentiles, for "more than 88% of players" lines on the cards.
  const scalarQuantiles = Object.fromEntries(SCALAR_KEYS.map((k) => [k, quantiles(profiles.map((p) => p.scalars[k])).map((v) => +v.toPrecision(4))])) as Reference["scalarQuantiles"];
  const partial: Reference = {
    players: profiles.length, pairs: 0, scalars, scalarQuantiles, rawQuantiles: [],
    categoryQuantiles: {} as Reference["categoryQuantiles"],
  };

  // 2) Raw score distribution over all distinct pairs.
  const raws: number[] = [];
  const catVals: Record<Category, number[]> = Object.fromEntries(CATEGORIES.map((c) => [c, []])) as never;
  for (let i = 0; i < profiles.length; i++) {
    for (let j = i + 1; j < profiles.length; j++) {
      const cats = categorySimilarity(profiles[i], profiles[j], partial);
      raws.push(rawScore(cats));
      for (const c of CATEGORIES) catVals[c].push(cats[c]);
    }
  }
  const ref: Reference = {
    ...partial,
    pairs: raws.length,
    rawQuantiles: quantiles(raws),
    categoryQuantiles: Object.fromEntries(CATEGORIES.map((c) => [c, quantiles(catVals[c])])) as Reference["categoryQuantiles"],
  };
  fs.writeFileSync(OUT, JSON.stringify(ref));
  console.log(`wrote ${path.relative(process.cwd(), OUT)} from ${raws.length} pairs`);

  // 3) Signal check: split each player's games into odd/even halves and blend the halves.
  const selfPct: number[] = [];
  for (const p of players) {
    if (p.games.length < 2 * MIN_GAMES) continue;
    const sorted = [...p.games].sort((a, b) => a.startAt - b.startAt);
    const a = buildProfile(sorted.filter((_, i) => i % 2 === 0), p.info);
    const b = buildProfile(sorted.filter((_, i) => i % 2 === 1), p.info);
    selfPct.push(percentile(rawScore(categorySimilarity(a, b, ref)), ref.rawQuantiles));
  }
  selfPct.sort((a, b) => a - b);
  const med = selfPct[Math.floor(selfPct.length / 2)];
  console.log(`\nSIGNAL CHECK (same player, two halves), n=${selfPct.length}`);
  console.log(`  median percentile vs random pairs: ${(med * 100).toFixed(1)}%`);
  console.log(`  share above 90th percentile: ${((selfPct.filter((x) => x >= 0.9).length / selfPct.length) * 100).toFixed(0)}%`);
  console.log(`  worst 5: ${selfPct.slice(0, 5).map((x) => (x * 100).toFixed(0) + "%").join(", ")}`);

  console.log("\nraw score quantiles p5/p25/p50/p75/p95:", [5, 25, 50, 75, 95].map((q) => ref.rawQuantiles[q].toFixed(3)).join(" / "));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
