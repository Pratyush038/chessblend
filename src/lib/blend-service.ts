import { cache } from "./cache";
import { fetchPlayer } from "./fetch";
import reference from "./reference.json";
import { blend, BlendResult, Reference } from "./score";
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
  topWhite: { name: string; share: number }[];
  topBlack: { name: string; share: number }[];
}

export interface BlendResponse extends BlendResult {
  players: [PlayerSummary, PlayerSummary];
  cache: { store: "redis" | "memory"; hits: [boolean, boolean] };
}

// ---------- profile cache ----------
// We cache the computed profile (a few KB), not the raw games (MBs). Bump PROFILE_VERSION whenever
// traits, the fetch window or the calibration change, so stale profiles are ignored automatically.
const PROFILE_VERSION = "v3";
const PROFILE_TTL_SEC = 60 * 60;
const MISS_TTL_SEC = 10 * 60; // remember "not found" / "too few games" briefly too
const LOCK_TTL_SEC = 60;

type CachedProfile =
  | { kind: "ok"; info: PlayerInfo; profile: Profile; fetchedAt: number }
  | { kind: "not_found" }
  | { kind: "too_few"; info: PlayerInfo; games: number };

const inflight = new Map<string, Promise<CachedProfile>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadFresh(ref: PlayerRef): Promise<CachedProfile> {
  try {
    console.info(`[blend] fetching ${ref.platform}:${ref.username}`);
    const { info, games } = await fetchPlayer(ref);
    if (games.length < MIN_GAMES) return { kind: "too_few", info, games: games.length };
    return { kind: "ok", info, profile: buildProfile(games, info), fetchedAt: Date.now() };
  } catch (e) {
    if (e instanceof PlayerNotFoundError) return { kind: "not_found" };
    throw e; // network / rate-limit errors are not cached
  }
}

/** Cached profile lookup. Only one fetch per username runs at a time, across requests and instances. */
async function getProfile(ref: PlayerRef): Promise<{ info: PlayerInfo; profile: Profile; cached: boolean }> {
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
  return { info: entry.info, profile: entry.profile, cached };
}

function summarise(info: PlayerInfo, p: Profile): PlayerSummary {
  return {
    platform: info.platform,
    username: info.username,
    avatar: info.avatar,
    country: info.country,
    games: p.games,
    peakHour: p.facts.peakHour,
    favouritePiece: p.facts.favouritePiece,
    formats: p.dists.formats,
    topWhite: p.facts.topWhite,
    topBlack: p.facts.topBlack,
  };
}

/** Player `a` is the person using the app ("you"); `b` is the friend. */
export async function blendPlayers(a: PlayerRef, b: PlayerRef): Promise<BlendResponse> {
  const [pa, pb] = await Promise.all([getProfile(a), getProfile(b)]);
  const result = blend(pa.profile, pb.profile, pb.info.username, reference as Reference);
  return {
    ...result,
    players: [summarise(pa.info, pa.profile), summarise(pb.info, pb.profile)],
    cache: { store: cache.kind, hits: [pa.cached, pb.cached] },
  };
}

/** "chesscom:prats_3" or "lichess:EricRosen" -> PlayerRef */
export function parseRef(s: string | null): PlayerRef | null {
  if (!s) return null;
  const [platform, ...rest] = s.split(":");
  const username = rest.join(":").trim();
  if ((platform !== "chesscom" && platform !== "lichess") || !/^[A-Za-z0-9_-]{2,30}$/.test(username)) return null;
  return { platform, username };
}
