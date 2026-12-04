import { randomBytes } from "node:crypto";
import { cache } from "./cache";
import { fetchPlayer, MAX_GAMES } from "./fetch";
import { fetchLichessGames } from "./fetch/lichess";
import { Master, MastersFile, matchPercent, rankMasters } from "./masters";
import mastersData from "./masters.json";
import reference from "./reference.json";
import { buildPersona, Persona } from "./persona";
import { getRivalry } from "./rivalry";
import { blend, BlendResult, Reference } from "./score";
import { flipTogether, summariseTogether, togetherByOpponent, TogetherStats } from "./together";
import { buildProfile, Profile } from "./traits";
import { Platform, PlayerInfo, PlayerNotFoundError, PlayerRef } from "./types";

export const MIN_GAMES = 20;

export class NotEnoughGamesError extends Error {
  constructor(public player: PlayerInfo, public games: number) {
    super(`${player.username} has only ${games} games in the last 12 months (need ${MIN_GAMES})`);
  }
}

export interface PlayerSummary {
  platform: Platform;
  username: string;
  avatar?: string;
  country?: string;
  games: number;
  peakHour: number;
  favouritePiece: string;
  formats: Record<string, number>;
  /** Share of games in six 4-hour buckets of local time, starting at midnight. */
  hours: number[];
  firstMove: { move: string; share: number } | null;
  topWhite: Profile["facts"]["topWhite"];
  topBlack: Profile["facts"]["topBlack"];
  winEnds: Record<string, number>;
  stats: { gamesPerDay: number; avgMoves: number; clockUse: number; drawRate: number; nightShare: number };
  /** Chess personality. Missing on results stored before it existed. */
  persona?: Persona;
}

/** A stored blend, shown at /b/<id>. Player 0 is "you", player 1 the friend. */
export interface BlendRecord extends BlendResult {
  kind: "blend";
  id: string;
  createdAt: number;
  players: [PlayerSummary, PlayerSummary];
  /** Games the two have played against each other (same platform only), from player 0's side. */
  together: TogetherStats | null;
  /** Chess.com pairs: the full history is still being fetched in the background (see rivalry.ts). */
  rivalryPending?: boolean;
}

export interface MasterSummary {
  name: string;
  title: string | null;
  platform: Platform;
  username: string;
  avatar: string | null;
  country: string | null;
  /** 40..98 match %: how this pair compares with other players' top-five masters (see matchPercent). */
  match: number;
}

/** A stored "Which master are you?" result, shown at /m/<id>. */
export interface MatchRecord {
  kind: "match";
  id: string;
  createdAt: number;
  player: PlayerSummary;
  mastersCompared: number;
  top: MasterSummary[];
  /** Full blend between the user and their #1 master. */
  best: BlendResult & { master: PlayerSummary };
}

// ---------- profile cache ----------
// We cache the computed profile (a few KB), not the raw games (MBs). Bump PROFILE_VERSION whenever
// traits, the fetch window or the calibration change, so stale profiles are ignored automatically.
const PROFILE_VERSION = "v8";
const PROFILE_TTL_SEC = 60 * 60;
const MISS_TTL_SEC = 10 * 60; // remember "not found" / "too few games" briefly too
const LOCK_TTL_SEC = 60;

type CachedProfile =
  | { kind: "ok"; info: PlayerInfo; profile: Profile; together: Record<string, TogetherStats>; fetchedAt: number }
  | { kind: "not_found" }
  | { kind: "too_few"; info: PlayerInfo; games: number };

const inflight = new Map<string, Promise<CachedProfile>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadFresh(ref: PlayerRef): Promise<CachedProfile> {
  try {
    console.info(`[blend] fetching ${ref.platform}:${ref.username}`);
    const { info, games } = await fetchPlayer(ref);
    if (games.length < MIN_GAMES) return { kind: "too_few", info, games: games.length };
    // Hitting the game cap means we only have the player's most recent games, not a full year.
    const scope = games.length >= MAX_GAMES[ref.platform] ? "recent" : "year";
    return { kind: "ok", info, profile: buildProfile(games, info), together: togetherByOpponent(games, scope), fetchedAt: Date.now() };
  } catch (e) {
    if (e instanceof PlayerNotFoundError) return { kind: "not_found" };
    throw e; // network / rate-limit errors are not cached
  }
}

/** Cached profile lookup. Only one fetch per username runs at a time, across requests and instances. */
async function getProfile(ref: PlayerRef): Promise<{ info: PlayerInfo; profile: Profile; together: Record<string, TogetherStats>; cached: boolean }> {
  const key = `profile:${PROFILE_VERSION}:${ref.platform}:${ref.username.toLowerCase()}`;

  let cached = true;
  let entry = await cache.get<CachedProfile>(key);
  if (!entry) {
    cached = false;
    let pending = inflight.get(key); // same instance: share the in-progress fetch
    if (!pending) {
      pending = (async () => {
        const lock = `lock:${key}`;
        const mine = await cache.setIfAbsent(lock, "1", LOCK_TTL_SEC);
        if (!mine) {
          // Another instance is fetching this player: wait for its result instead of hitting the API again.
          for (let i = 0; i < 40; i++) {
            await sleep(1000);
            const ready = await cache.get<CachedProfile>(key);
            if (ready) return ready;
          }
        }
        try {
          const fresh = await loadFresh(ref);
          await cache.set(key, fresh, fresh.kind === "ok" ? PROFILE_TTL_SEC : MISS_TTL_SEC);
          return fresh;
        } finally {
          if (mine) await cache.del(lock);
        }
      })().finally(() => inflight.delete(key));
      inflight.set(key, pending);
    }
    entry = await pending;
  }

  if (entry.kind === "not_found") throw new PlayerNotFoundError(ref);
  if (entry.kind === "too_few") throw new NotEnoughGamesError(entry.info, entry.games);
  return { info: entry.info, profile: entry.profile, together: entry.together, cached };
}

function summarise(info: Pick<PlayerInfo, "platform" | "username" | "avatar" | "country">, p: Profile): PlayerSummary {
  const first = Object.entries(p.dists.firstMove).sort((x, y) => y[1] - x[1])[0];
  return {
    platform: info.platform,
    username: info.username,
    avatar: info.avatar ?? undefined,
    country: info.country ?? undefined,
    games: p.games,
    peakHour: p.facts.peakHour,
    favouritePiece: p.facts.favouritePiece,
    formats: p.dists.formats,
    hours: Array.from({ length: 6 }, (_, i) => p.dists.hours[String(i)] ?? 0),
    firstMove: first ? { move: first[0], share: first[1] } : null,
    topWhite: p.facts.topWhite,
    topBlack: p.facts.topBlack,
    winEnds: p.dists.winEnds,
    stats: {
      gamesPerDay: p.scalars.gamesPerDay,
      avgMoves: p.scalars.avgLength,
      clockUse: p.scalars.clockUse,
      drawRate: p.scalars.drawRate,
      nightShare: p.scalars.nightShare,
    },
    persona: buildPersona(p, reference as Reference),
  };
}

// ---------- stored results ----------
// Every blend gets its own id and link, so a result stays the same even after profiles refresh.
const RECORD_TTL_SEC = 90 * 24 * 60 * 60;
const ID_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/l/I

function newId(): string {
  const bytes = randomBytes(8);
  let id = "";
  for (const b of bytes) id += ID_ALPHABET[b % ID_ALPHABET.length];
  return id;
}

const recordKey = (kind: "blend" | "match", id: string) => `${kind}:${id}`;
export const isValidId = (id: string) => /^[A-Za-z0-9]{8}$/.test(id);

type Loaded = Awaited<ReturnType<typeof getProfile>>;

/**
 * Games between the two players, from A's side. Lichess can filter by opponent directly, so we ask
 * for their full history. Chess.com can't, so we use what each player's own fetch already found and
 * keep whichever side saw more of their games.
 */
async function gamesTogether(pa: Loaded, pb: Loaded): Promise<TogetherStats | null> {
  if (pa.info.platform !== pb.info.platform) return null;
  if (pa.info.platform === "lichess") {
    try {
      const games = await fetchLichessGames(pa.info.username, null, 500, pb.info.username);
      return summariseTogether(games, "all");
    } catch (e) {
      console.warn("[blend] lichess head-to-head lookup failed, using cached games", e);
    }
  }
  const fromA = pa.together[pb.info.username.toLowerCase()] ?? null;
  const fromB = pb.together[pa.info.username.toLowerCase()];
  const flipped = fromB ? flipTogether(fromB) : null;
  if (!fromA) return flipped;
  if (!flipped) return fromA;
  return flipped.games > fromA.games ? flipped : fromA;
}

/** Regular opponents get a duo name about that, whatever their habits say. */
function applyTogether(record: BlendRecord, together: TogetherStats | null) {
  record.together = together;
  if (together && together.games >= 10) {
    record.personality = { name: "Old Sparring Partners", tagline: `${together.games} games together and counting.` };
  }
}

/** Player `a` is the person using the app ("you"); `b` is the friend. */
export async function createBlend(a: PlayerRef, b: PlayerRef): Promise<BlendRecord> {
  const [pa, pb] = await Promise.all([getProfile(a), getProfile(b)]);
  const chessCom = pa.info.platform === "chesscom" && pb.info.platform === "chesscom";
  const full = chessCom ? await getRivalry(pa.info.username, pb.info.username) : null;
  const done = full?.status === "done";
  const result = blend(pa.profile, pb.profile, pb.info.username, reference as Reference, pa.info.username);
  const record: BlendRecord = {
    ...result,
    kind: "blend",
    id: newId(),
    createdAt: Date.now(),
    players: [summarise(pa.info, pa.profile), summarise(pb.info, pb.profile)],
    together: null,
    rivalryPending: chessCom && !done,
  };
  applyTogether(record, done ? full!.stats : await gamesTogether(pa, pb));
  await cache.set(recordKey("blend", record.id), record, RECORD_TTL_SEC);
  return record;
}

/**
 * If a Chess.com pair's full history has arrived since the blend was made, put it in the record
 * (and save it, so shared links show it too). Returns the record, updated or not.
 */
export async function refreshRivalry(record: BlendRecord): Promise<BlendRecord> {
  if (!record.rivalryPending) return record;
  const [a, b] = record.players;
  const full = await getRivalry(a.username, b.username);
  if (full?.status !== "done") {
    // The background run died (or never started): stop waiting and keep the year's numbers.
    if (!full && Date.now() - record.createdAt > 6 * 60_000) {
      const settled = { ...record, rivalryPending: false };
      await cache.set(recordKey("blend", record.id), settled, RECORD_TTL_SEC);
      return settled;
    }
    return record;
  }
  // Keep the year's numbers if the full lookup somehow found fewer games.
  const better = full.stats && (!record.together || full.stats.games >= record.together.games) ? full.stats : record.together;
  const updated: BlendRecord = { ...record, rivalryPending: false };
  applyTogether(updated, better);
  await cache.set(recordKey("blend", record.id), updated, RECORD_TTL_SEC);
  return updated;
}

const MASTERS = mastersData as unknown as MastersFile;
export const MASTER_COUNT = MASTERS.masters.length;

export async function createMatch(a: PlayerRef): Promise<MatchRecord> {
  const pa = await getProfile(a);
  const me = (m: Master) => m.platform === a.platform && m.username.toLowerCase() === a.username.toLowerCase();
  const pool: MastersFile = { ...MASTERS, masters: MASTERS.masters.filter((m) => !me(m)) };
  const ranked = rankMasters(pa.profile, pool);
  const best = ranked[0].master;
  const record: MatchRecord = {
    kind: "match",
    id: newId(),
    createdAt: Date.now(),
    player: summarise(pa.info, pa.profile),
    mastersCompared: pool.masters.length,
    top: ranked.slice(0, 5).map(({ master: m, match }) => ({
      name: m.name,
      title: m.title,
      platform: m.platform,
      username: m.username,
      avatar: m.avatar,
      country: m.country,
      match: matchPercent(match),
    })),
    best: {
      ...blend(pa.profile, best.profile, best.name, reference as Reference, pa.info.username),
      master: summarise({ ...best, avatar: best.avatar ?? undefined, country: best.country ?? undefined }, best.profile),
    },
  };
  await cache.set(recordKey("match", record.id), record, RECORD_TTL_SEC);
  return record;
}

export async function getBlendRecord(id: string): Promise<BlendRecord | null> {
  return isValidId(id) ? cache.get<BlendRecord>(recordKey("blend", id)) : null;
}

export async function getMatchRecord(id: string): Promise<MatchRecord | null> {
  return isValidId(id) ? cache.get<MatchRecord>(recordKey("match", id)) : null;
}

/** "chesscom:prats_3" or "lichess:EricRosen" -> PlayerRef */
export function parseRef(s: string | null): PlayerRef | null {
  if (!s) return null;
  const [platform, ...rest] = s.split(":");
  const username = rest.join(":").trim();
  if ((platform !== "chesscom" && platform !== "lichess") || !/^[A-Za-z0-9_-]{2,30}$/.test(username)) return null;
  return { platform, username };
}
