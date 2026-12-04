import { Figure, HABIT_FIGURE } from "./habits";
import { percentile, Reference } from "./score";
import { Profile, ScalarKey } from "./traits";

/**
 * A chess personality for one player, from their most unusual habits compared with the reference
 * pool. Like Spotify's listening personality: a label people want to share about themselves.
 */
export interface Persona {
  key: string;
  name: string;
  /** No pronouns, so it works for "you" and for a friend. */
  tagline: string;
  /** Piece drawn on the card. */
  piece: "K" | "Q" | "R" | "B" | "N" | "P";
  /** Two or three concrete numbers that back the label up. */
  receipts: Receipt[];
}

export interface Receipt extends Figure {
  /** "Top 6% of players" style comparison with the pool, when the number is unusual. */
  note?: string;
}

type Need = [ScalarKey, "hi" | "lo"];

interface Archetype {
  key: string;
  name: string;
  tagline: string;
  piece: Persona["piece"];
  needs: Need[];
}

// Order matters only for ties. Combined archetypes need every habit to be unusual and get a small
// bonus, so "2am Bullet Gremlin" beats a plain "Night Owl" when both fit.
const ARCHETYPES: Archetype[] = [
  { key: "gremlin", name: "The 2am Bullet Gremlin", tagline: "Bullet after midnight is a lifestyle, not a phase.", piece: "N", needs: [["nightShare", "hi"], ["bulletShare", "hi"]] },
  { key: "tilt", name: "The Tilt Machine", tagline: "Lost? Queue again. Lost? Queue again.", piece: "K", needs: [["playAfterLoss", "hi"], ["sessionLength", "hi"]] },
  { key: "grinder", name: "The Grinder", tagline: "No position is lost until the king is actually gone.", piece: "R", needs: [["avgLength", "hi"], ["resignRate", "lo"]] },
  { key: "berserker", name: "The Berserker", tagline: "Queen out early, pawns charging, safety optional.", piece: "Q", needs: [["earlyQueen", "hi"], ["flankPawn", "hi"]] },
  { key: "kingwalker", name: "The King Walker", tagline: "Castling is more of a suggestion.", piece: "K", needs: [["kingWalk", "hi"], ["noCastle", "hi"]] },
  { key: "thinker", name: "The Deep Thinker", tagline: "Every move gets the time it deserves. Sometimes more.", piece: "B", needs: [["rapidShare", "hi"], ["clockUse", "hi"]] },
  { key: "owl", name: "The Night Owl", tagline: "The best chess happens after everyone else logs off.", piece: "N", needs: [["nightShare", "hi"]] },
  { key: "bird", name: "The Early Bird", tagline: "Coffee, then chess. Possibly at the same time.", piece: "P", needs: [["morningShare", "hi"]] },
  { key: "flag", name: "The Flag Hunter", tagline: "Why find mate when the clock can do it?", piece: "R", needs: [["flagWins", "hi"]] },
  { key: "executioner", name: "The Executioner", tagline: "Doesn't wait for a resignation. Delivers checkmate.", piece: "Q", needs: [["mateWins", "hi"]] },
  { key: "premover", name: "The Premove Merchant", tagline: "Moves before the opponent has finished theirs.", piece: "N", needs: [["premoveRate", "hi"]] },
  { key: "marathon", name: "The Marathoner", tagline: "One more game. Thirty more games.", piece: "P", needs: [["gamesPerDay", "hi"]] },
  { key: "loyal", name: "The Creature of Habit", tagline: "Same opening, every game, no regrets.", piece: "B", needs: [["loyalty", "hi"]] },
  { key: "wildcard", name: "The Wildcard", tagline: "Nobody knows what's coming on move one. Not even the player.", piece: "N", needs: [["loyalty", "lo"]] },
  { key: "peace", name: "The Peacemaker", tagline: "Always happy to shake hands.", piece: "K", needs: [["drawRate", "hi"]] },
  { key: "weekend", name: "The Weekend Warrior", tagline: "Monday to Friday is just waiting for Saturday.", piece: "R", needs: [["weekendShare", "hi"]] },
  { key: "speed", name: "The Speed Demon", tagline: "Thinks fast, moves faster, keeps the clock full.", piece: "N", needs: [["clockUse", "lo"]] },
  { key: "checker", name: "The Check Spammer", tagline: "If there's a check, it's getting played.", piece: "Q", needs: [["checkRate", "hi"]] },
];

const FALLBACK = { key: "allrounder", name: "The All-Rounder", tagline: "Balanced on every front. Annoyingly hard to read.", piece: "K" as const };

/** Habits a receipt can be built from. Leaves out ones that mean little on their own. */
const RECEIPT_KEYS = Object.keys(HABIT_FIGURE) as ScalarKey[];
/** Figures that move opposite to their habit: fewer resignations means more games played on. */
const INVERTED = new Set<ScalarKey>(["resignRate", "loyalty"]);
/** A low figure is only worth showing for these ("0% premoves" is not a fun fact). */
const LOW_FIGURES = new Set<ScalarKey>(["clockUse", "avgLength"]);
/** Habit direction that makes the shown figure high. */
const figureHigh = (k: ScalarKey): Need[1] => (INVERTED.has(k) ? "lo" : "hi");

/** 0..1: how unusual a habit is in the given direction (0.95 = beyond 95% of players). */
function strength(p: Profile, ref: Reference, [k, dir]: Need): number {
  const q = ref.scalarQuantiles?.[k];
  if (!q) return 0.5;
  const pct = percentile(p.scalars[k], q);
  return dir === "hi" ? pct : 1 - pct;
}

function receipt(p: Profile, ref: Reference, need: Need): Receipt | null {
  const [k, dir] = need;
  const fig = HABIT_FIGURE[k]?.(p.scalars[k]);
  if (!fig) return null;
  const s = strength(p, ref, need);
  const beyond = Math.round(s * 100);
  // Describe the figure as shown, not the underlying habit (see INVERTED).
  const shownHigh = dir === figureHigh(k);
  const note = s < 0.75 ? undefined : shownHigh ? `Top ${Math.max(1, 100 - beyond)}% of players` : `Lower than ${Math.min(99, beyond)}% of players`;
  return { ...fig, note };
}

export function buildPersona(p: Profile, ref: Reference): Persona {
  let best: { a: Archetype; score: number } | null = null;
  for (const a of ARCHETYPES) {
    const ss = a.needs.map((n) => strength(p, ref, n));
    if (Math.min(...ss) < (a.needs.length > 1 ? 0.7 : 0)) continue;
    const score = ss.reduce((x, y) => x + y, 0) / ss.length + (a.needs.length > 1 ? 0.04 : 0);
    if (!best || score > best.score) best = { a, score };
  }
  const chosen = best && best.score >= 0.8 ? best.a : null;

  // Receipts: the archetype's own habits first, then the player's next most unusual ones.
  const needs: Need[] = [...(chosen?.needs ?? [])];
  const others = RECEIPT_KEYS.flatMap((k): [Need, number][] => {
    const up = figureHigh(k), down: Need[1] = up === "hi" ? "lo" : "hi";
    return [
      [[k, up], strength(p, ref, [k, up])],
      ...(LOW_FIGURES.has(k) ? [[[k, down], strength(p, ref, [k, down])] as [Need, number]] : []),
    ];
  })
    .filter(([n]) => !needs.some(([k]) => k === n[0]))
    .sort((x, y) => y[1] - x[1]);
  for (const [n] of others) {
    if (needs.length >= 3) break;
    if (!needs.some(([k]) => k === n[0])) needs.push(n);
  }
  const receipts = needs.slice(0, 3).map((n) => receipt(p, ref, n)).filter((r): r is Receipt => !!r);

  const base = chosen ?? FALLBACK;
  return { key: base.key, name: base.name, tagline: base.tagline, piece: base.piece, receipts };
}
