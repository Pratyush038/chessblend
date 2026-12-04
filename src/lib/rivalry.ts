import { cache } from "./cache";
import { fetchChessComArchives, fetchChessComMonthVs } from "./fetch/chesscom";
import { flipTogether, summariseTogether, TogetherStats, withVariants } from "./together";
import { Game, Result } from "./types";

/**
 * Full head-to-head history for two Chess.com players. Chess.com's public API has no head-to-head
 * endpoint, so we read one player's monthly archives (one request per month, however many games)
 * and keep the games against the other. That takes 1-2 minutes for someone who has played for
 * years, so it runs in the background while the result story plays, and the result is cached per pair.
 */

const VERSION = "v2";
const DONE_TTL_SEC = 24 * 60 * 60; // the record changes as they keep playing, so refresh daily
const RUNNING_TTL_SEC = 6 * 60; // a crashed run frees the pair after this
const CONCURRENCY = 2; // Chess.com asks for serial access; two streams has been fine in practice
const BUDGET_MS = 240_000; // stay under the serverless time limit (maxDuration 300)

export interface RivalryEntry {
  status: "running" | "done";
  /** Stats from `side`'s point of view (lowercase username). */
  side: string;
  stats: TogetherStats | null;
  monthsDone: number;
  monthsTotal: number;
  updatedAt: number;
}

const pairKey = (a: string, b: string) => {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()].sort();
  return `rivalry:${VERSION}:chesscom:${x}:${y}`;
};

/** The cached rivalry seen from `me`'s side, or null if nothing is cached. */
export async function getRivalry(me: string, opponent: string): Promise<(RivalryEntry & { stats: TogetherStats | null }) | null> {
  const e = await cache.get<RivalryEntry>(pairKey(me, opponent));
  if (!e) return null;
  const stats = e.stats && e.side !== me.toLowerCase() ? flipTogether(e.stats) : e.stats;
  return { ...e, side: me.toLowerCase(), stats };
}

/** Months (YYYY*12+M) present in an archive list. */
const monthOf = (url: string) => {
  const [y, m] = url.split("/").slice(-2).map(Number);
  return y * 12 + m;
};

/**
 * Download the whole history between `a` and `b` and cache it. Safe to call repeatedly: a pair
 * that is already running or recently done is skipped. Returns once the work finishes.
 */
export async function backfillRivalry(a: string, b: string): Promise<void> {
  const key = pairKey(a, b);
  const existing = await cache.get<RivalryEntry>(key);
  if (existing?.status === "done") return;
  if (!(await cache.setIfAbsent(`lock:${key}`, "1", RUNNING_TTL_SEC))) return;

  const started = Date.now();
  const side = a.toLowerCase();
  try {
    const [archA, archB] = await Promise.all([fetchChessComArchives(a), fetchChessComArchives(b)]);
    if (!archA || !archB) return;
    // Only months where both played can contain games between them.
    const bMonths = new Set(archB.map(monthOf));
    const months = archA.filter((u) => bMonths.has(monthOf(u))).reverse(); // newest first

    const games: Game[] = [];
    const variants: Result[] = [];
    let done = 0;
    const save = async (status: RivalryEntry["status"]) => {
      const complete = done === months.length;
      const stats = withVariants(summariseTogether(games, complete ? "all" : "partial"), variants);
      const entry: RivalryEntry = { status, side, stats, monthsDone: done, monthsTotal: months.length, updatedAt: Date.now() };
      await cache.set(key, entry, status === "done" ? DONE_TTL_SEC : RUNNING_TTL_SEC);
    };
    await save("running");

    let next = 0;
    const worker = async () => {
      while (next < months.length && Date.now() - started < BUDGET_MS) {
        const url = months[next++];
        try {
          const month = await fetchChessComMonthVs(url, a, b);
          games.push(...month.games);
          variants.push(...month.variants);
        } catch (e) {
          console.warn(`[rivalry] ${url} failed`, (e as Error).message);
        }
        done++;
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    // Months are taken newest first, so anything cut off by the budget is the oldest stretch.
    await save("done");
    console.info(`[rivalry] ${a} vs ${b}: ${games.length} games from ${done}/${months.length} months in ${Date.now() - started} ms`);
  } catch (e) {
    console.warn("[rivalry] backfill failed", e);
  } finally {
    await cache.del(`lock:${key}`);
  }
}
