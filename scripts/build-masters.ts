/**
 * Builds src/lib/masters.json: habit profiles of well-known titled players and chess creators,
 * for the "Which master are you?" mode.
 *
 *   npx tsx scripts/build-masters.ts            # fetch (cached in scripts/data/masters) + build
 *   npx tsx scripts/build-masters.ts --offline  # rebuild from the cache only
 *   npx tsx scripts/build-masters.ts --refresh  # refetch everyone (run every few weeks)
 *
 * Each master also gets the distribution of raw blend scores against the calibration pool, so a
 * user is ranked by how unusually close they are to that master ("closer than 97% of players"),
 * not by raw score. Otherwise the master with the most typical habits would win for everyone.
 */
import fs from "node:fs";
import path from "node:path";
import { fetchPlayer } from "../src/lib/fetch";
import { getJson, USER_AGENT } from "../src/lib/fetch/http";
import { balancedScore, matchPercent, rankMasters, type Master, type MastersFile } from "../src/lib/masters";
import { categorySimilarity, percentile, rawScore, Reference } from "../src/lib/score";

const TITLES = new Set(["GM", "IM", "FM", "CM", "NM", "WGM", "WIM", "WFM", "WCM"]);
import { buildProfile, Profile } from "../src/lib/traits";
import { Game, PlayerInfo } from "../src/lib/types";
import reference from "../src/lib/reference.json";

const DATA = path.join(__dirname, "data");
const CACHE = path.join(DATA, "masters");
const OUT = path.join(__dirname, "..", "src", "lib", "masters.json");
const MIN_GAMES = 40;

/**
 * Candidate accounts with the person we expect behind each one. `expect` must appear in the
 * account's real name (case-insensitive) or the account is dropped, so a wrong guess never ends
 * up labelled as a famous player. Accounts that hide their real name need `trust: true`, which
 * is only for accounts well known to belong to that person.
 */
interface Candidate { platform: "chesscom" | "lichess"; username: string; name: string; expect: string; trust?: boolean; tag?: string }

const C = (username: string, name: string, expect = name.split(" ").pop()!, trust = false, tag?: string): Candidate =>
  ({ platform: "chesscom", username, name, expect, trust, tag });
const L = (username: string, name: string, expect = name.split(" ").pop()!, trust = false, tag?: string): Candidate =>
  ({ platform: "lichess", username, name, expect, trust, tag });

const CANDIDATES: Candidate[] = [
  // Chess.com: elite
  C("MagnusCarlsen", "Magnus Carlsen"),
  C("Hikaru", "Hikaru Nakamura"),
  C("FabianoCaruana", "Fabiano Caruana"),
  C("Firouzja2003", "Alireza Firouzja"),
  C("GukeshDommaraju", "Gukesh Dommaraju", "Gukesh"),
  C("rpragchess", "Praggnanandhaa R", "Praggnanandhaa"),
  C("ArjunErigaisi", "Arjun Erigaisi", "Erigaisi"),
  C("Arjun_Erigaisi", "Arjun Erigaisi", "Erigaisi"),
  C("viditchess", "Vidit Gujrathi", "Gujrathi"),
  C("NihalSarin", "Nihal Sarin", "Sarin"),
  C("LachesisQ", "Ian Nepomniachtchi", "Nepomniachtchi"),
  C("LevonAronian", "Levon Aronian"),
  C("AnishGiri", "Anish Giri"),
  C("GMWSO", "Wesley So", "So", true),
  C("DanielNaroditsky", "Daniel Naroditsky"),
  C("LyonBeast", "Maxime Vachier-Lagrave", "Vachier", true),
  C("Polish_fighter3000", "Jan-Krzysztof Duda", "Duda", true),
  C("VladimirKramnik", "Vladimir Kramnik"),
  C("ChessWarrior7197", "Nodirbek Abdusattorov", "Abdusattorov", true),
  C("Duhless", "Daniil Dubov", "Dubov"),
  C("HansOnTwitch", "Hans Niemann", "Niemann", true),
  C("Grischuk", "Alexander Grischuk"),
  C("Tradjabov", "Teimour Radjabov", "Radjabov"),
  C("Jospem", "Jose Martinez", "Martinez", true),
  C("Oleksandr_Bortnyk", "Oleksandr Bortnyk", "Bortnyk"),
  C("SamShankland", "Sam Shankland"),
  C("Chefshouse", "Aryan Tari", "Tari"),
  C("Javokhir_Sindarov", "Javokhir Sindarov", "Sindarov"),
  C("Vincent_Keymer", "Vincent Keymer", "Keymer"),
  C("Raunak_Sadhwani", "Raunak Sadhwani", "Sadhwani"),
  C("AlirezaFirouzja", "Alireza Firouzja"),
  C("Hou_Yifan", "Hou Yifan", "Hou"),
  C("JuWenjun", "Ju Wenjun", "Ju"),
  C("Humpy_Koneru", "Koneru Humpy", "Koneru"),
  C("Divya_Deshmukh", "Divya Deshmukh", "Deshmukh"),
  C("Vaishali_Rameshbabu", "Vaishali Rameshbabu", "Vaishali"),
  // Chess.com: creators
  C("GothamChess", "Levy Rozman", "Rozman"),
  C("IMRosen", "Eric Rosen", "Rosen"),
  C("AnnaCramling", "Anna Cramling", "Cramling"),
  C("AlexandraBotez", "Alexandra Botez", "Botez"),
  C("BotezLive", "Andrea Botez", "Botez", true),
  C("Chessbrah", "Eric Hansen", "Hansen", true),
  C("GingerGM", "Simon Williams", "Williams", true),
  C("Ben_Finegold", "Ben Finegold", "Finegold"),
  C("agadmator", "Antonio Radić", "Radi", true),
  C("SamayRaina", "Samay Raina", "Raina", true, "Comedian"),
  C("Sagar_Shah", "Sagar Shah", "Shah"),
  C("DinaBelenkaya", "Dina Belenkaya", "Belenkaya"),
  C("NemsKo", "Nemo Zhou", "Zhou"),
  C("Qiyu", "Qiyu Zhou", "Zhou"),
  C("Chessnetwork", "Jerry (ChessNetwork)", "Jerry"),
  C("Fins0905", "John Bartholomew", "Bartholomew"),
  C("JohnBartholomew", "John Bartholomew", "Bartholomew"),
  C("NoelStuddard", "Noel Studer", "Studer"),
  C("Kevin_Bordi", "Kevin Bordi", "Bordi"),
  C("Kingscrusher-YouTube", "Tryfon Gavriel", "Gavriel"),
  C("TheChessNerd", "Jonathan Schrantz", "Schrantz"),
  C("NateSolon", "Nate Solon", "Solon"),
  C("Aman_Hambleton", "Aman Hambleton", "Hambleton"),
  C("Ultraman1324", "Andrew Tang", "Tang"),
  C("JohanSebastianChess", "Johan-Sebastian Christiansen", "Christiansen"),
  // Lichess
  L("DrNykterstein", "Magnus Carlsen", "Carlsen", true),
  L("EricRosen", "Eric Rosen", "Rosen"),
  L("penguingm1", "Andrew Tang", "Tang", true),
  L("Zhigalko_Sergei", "Sergei Zhigalko", "Zhigalko"),
  L("nihalsarin2004", "Nihal Sarin", "Sarin", true),
  L("alireza2003", "Alireza Firouzja", "Firouzja", true),
  L("Night-King96", "Oleksandr Bortnyk", "Bortnyk", true),
  L("RebeccaHarris", "Daniel Naroditsky", "Naroditsky", true),
  L("ChessNetwork", "Jerry (ChessNetwork)", "Jerry", true),
  L("Fins", "John Bartholomew", "Bartholomew", true),
  L("Konevlad", "Vladislav Kovalev", "Kovalev", true),
  L("mutdpro", "Jan-Krzysztof Duda", "Duda"),
  L("DanielNaroditsky", "Daniel Naroditsky", "Naroditsky"),
  L("BahadirOzen", "Bahadir Ozen", "Ozen"),
  L("Lance5500", "Lance Henderson de La Fuente", "Henderson", true),
  L("German11", "Tuan Minh Le", "Le"),
  L("Msb2", "Matthias Blübaum", "Bl"),
  L("Vladimirovich9000", "Vladimir Kramnik", "Kramnik"),
  L("IMRosen", "Eric Rosen", "Rosen"),
  L("NoelStuder", "Noel Studer", "Studer"),
  L("Chess-Network", "Jerry (ChessNetwork)", "Jerry"),
  L("Nihal_Sarin", "Nihal Sarin", "Sarin"),
  L("AnnaCramling", "Anna Cramling", "Cramling"),
  L("GothamChess", "Levy Rozman", "Rozman"),
  L("thibault", "Thibault Duplessis", "Duplessis", true, "Lichess founder"),
];

interface Meta { title?: string; realName?: string; avatar?: string }

async function metaFor(c: Candidate): Promise<Meta | null> {
  if (c.platform === "chesscom") {
    const p = await getJson<{ title?: string; name?: string; avatar?: string }>(`https://api.chess.com/pub/player/${c.username.toLowerCase()}`);
    return p ? { title: p.title, realName: p.name, avatar: p.avatar } : null;
  }
  const res = await fetch(`https://lichess.org/api/user/${c.username}`, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return null;
  const u = await res.json();
  if (u.disabled || u.closed || u.tosViolation) return null;
  const real = u.profile?.realName ?? [u.profile?.firstName, u.profile?.lastName].filter(Boolean).join(" ");
  return { title: u.title, realName: real || undefined };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface CachedMaster { candidate: Candidate; meta: Meta; info: PlayerInfo; games: Game[] }

async function load(c: Candidate, mode: "normal" | "offline" | "refresh"): Promise<CachedMaster | null> {
  const file = path.join(CACHE, `${c.platform}_${c.username.toLowerCase()}.json`);
  if (mode !== "refresh" && fs.existsSync(file)) {
    const hit = JSON.parse(fs.readFileSync(file, "utf8"));
    return hit.skip ? null : { ...hit, candidate: c };
  }
  if (mode === "offline") return null;
  const skip = (why: string) => {
    console.log(`  - ${c.platform}:${c.username}: ${why}`);
    fs.writeFileSync(file, JSON.stringify({ skip: why }));
    return null;
  };
  const meta = await metaFor(c);
  if (!meta) return skip("not found");
  const nameOk = meta.realName && norm(meta.realName).includes(norm(c.expect));
  if (!nameOk && !c.trust) return skip(`name mismatch (title ${meta.title ?? "-"}, name "${meta.realName ?? ""}")`);
  try {
    const { info, games } = await fetchPlayer({ platform: c.platform, username: c.username });
    if (games.length < MIN_GAMES) return skip(`only ${games.length} games`);
    const entry = { candidate: c, meta, info, games };
    fs.writeFileSync(file, JSON.stringify(entry));
    console.log(`  + ${c.platform}:${c.username} (${meta.title ?? "no title"}, ${meta.realName ?? "?"}): ${games.length} games`);
    return entry;
  } catch (e) {
    console.log(`  ! ${c.platform}:${c.username}: ${(e as Error).message} (not cached, will retry)`);
    return null;
  }
}

function quantiles(xs: number[]): number[] {
  const s = [...xs].sort((a, b) => a - b);
  return Array.from({ length: 101 }, (_, i) => s[Math.min(s.length - 1, Math.round((i / 100) * (s.length - 1)))]);
}

function poolProfiles(): Profile[] {
  const dir = path.join(DATA, "players");
  return fs.readdirSync(dir)
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { info: PlayerInfo; games: Game[] })
    .filter((p) => p.games.length >= 30)
    .map((p) => buildProfile(p.games, p.info));
}

/** Round floats so the JSON shipped with the app stays small. */
function compact<T>(x: T): T {
  return JSON.parse(JSON.stringify(x, (_, v) => (typeof v === "number" && !Number.isInteger(v) ? +v.toFixed(4) : v)));
}

async function main() {
  const mode = process.argv.includes("--offline") ? "offline" : process.argv.includes("--refresh") ? "refresh" : "normal";
  fs.mkdirSync(CACHE, { recursive: true });
  const ref = reference as Reference;
  const pool = poolProfiles();

  const loaded: CachedMaster[] = [];
  for (const c of CANDIDATES) {
    const m = await load(c, mode);
    if (m) loaded.push(m);
  }

  // One entry per person: if someone has accounts on both platforms keep the one with more games.
  const byPerson = new Map<string, CachedMaster>();
  for (const m of loaded) {
    const prev = byPerson.get(m.candidate.name);
    if (!prev || m.games.length > prev.games.length) byPerson.set(m.candidate.name, m);
  }

  const people = [...byPerson.values()].sort((x, y) => x.candidate.name.localeCompare(y.candidate.name));
  const masters: Master[] = people.map((m) => {
    const profile = buildProfile(m.games, m.info);
    const raws = pool.map((p) => rawScore(categorySimilarity(p, profile, ref)));
    const mean = raws.reduce((x, y) => x + y, 0) / raws.length;
    const sd = Math.sqrt(raws.reduce((x, y) => x + (y - mean) ** 2, 0) / raws.length) || 1;
    const t = m.meta.title?.toUpperCase();
    return {
      platform: m.candidate.platform,
      username: m.info.username,
      name: m.candidate.name,
      title: t && TITLES.has(t) ? t : m.candidate.tag ?? null,
      avatar: m.meta.avatar ?? null,
      country: m.info.country ?? null,
      profile,
      mean,
      sd,
      bias: 0,
    };
  });

  // Balance: nudge each master's offset until every master is #1 for roughly the same number of
  // pool players. z[i][j] is pool player i's normalised score with master j.
  const z = pool.map((p) => masters.map((m) => balancedScore(p, m, ref)));
  const top = (i: number) => {
    let best = 0;
    for (let j = 1; j < masters.length; j++) if (z[i][j] + masters[j].bias > z[i][best] + masters[best].bias) best = j;
    return best;
  };
  const target = pool.length / masters.length;
  for (let it = 0; it < 400; it++) {
    const wins = new Array(masters.length).fill(0);
    for (let i = 0; i < pool.length; i++) wins[top(i)]++;
    masters.forEach((m, j) => (m.bias -= (0.02 * (wins[j] - target)) / target));
  }

  // Match % compares a pair with other players' top five masters, not with every pair: anyone's
  // best of 35 beats almost all random pairs, which made every result read 90-95%.
  const topFive = pool.flatMap((_, i) => masters.map((m, j) => z[i][j] + m.bias).sort((a, b) => b - a).slice(0, 5));
  const file: MastersFile = compact({ masters, matchQuantiles: quantiles(topFive) });
  fs.writeFileSync(OUT, JSON.stringify(file));
  console.log(`\nwrote ${masters.length} masters to ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
  console.log(`bias range ${Math.min(...masters.map((m) => m.bias)).toFixed(2)} to ${Math.max(...masters.map((m) => m.bias)).toFixed(2)}`);

  // Diversity: which master does each pool player get? Should be spread out, not one winner.
  const tops = new Map<string, number>();
  for (const p of pool) {
    const name = rankMasters(p, file)[0].master.name;
    tops.set(name, (tops.get(name) ?? 0) + 1);
  }
  const sorted = [...tops].sort((a, b) => b[1] - a[1]);
  console.log(`DIVERSITY: ${sorted.length} different #1 masters across ${pool.length} pool players; most common: ` +
    sorted.slice(0, 5).map(([n, k]) => `${n} ${k}`).join(", "));

  // Self-check: half of a master's games should find that same master near the top.
  const ranks: number[] = [];
  for (const m of people) {
    if (m.games.length < 80) continue;
    const half = buildProfile([...m.games].sort((x, y) => x.startAt - y.startAt).filter((_, i) => i % 2 === 0), m.info);
    ranks.push(rankMasters(half, file).findIndex((r) => r.master.name === m.candidate.name) + 1);
  }
  const shown = (x: number) => matchPercent(percentile(x, file.matchQuantiles));
  const firsts = pool.map((_, i) => shown(Math.max(...masters.map((m, j) => z[i][j] + m.bias)))).sort((a, b) => a - b);
  const fifths = pool.map((_, i) => shown(masters.map((m, j) => z[i][j] + m.bias).sort((a, b) => b - a)[4])).sort((a, b) => a - b);
  const q = (xs: number[]) => [0.05, 0.5, 0.95].map((f) => xs[Math.floor(f * (xs.length - 1))]).join("/");
  console.log(`MATCH %: #1 p5/p50/p95 = ${q(firsts)}, #5 = ${q(fifths)}`);
  console.log(`SELF-CHECK: master found at #1 for ${ranks.filter((r) => r === 1).length}/${ranks.length}, ` +
    `top 3 for ${ranks.filter((r) => r <= 3).length}/${ranks.length} (ranks: ${ranks.join(" ")})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
