import { categorySimilarity, percentile, rawScore, Reference } from "./score";
import { Profile } from "./traits";
import { Platform } from "./types";
import reference from "./reference.json";

/** A well-known player, precomputed by scripts/build-masters.ts. */
export interface Master {
  platform: Platform;
  username: string;
  name: string;
  title: string | null;
  avatar: string | null;
  country: string | null;
  profile: Profile;
  /** Raw blend score of this master against the calibration pool: mean and spread. */
  mean: number;
  sd: number;
  /**
   * Offset that makes each master equally likely to come out on top for typical players.
   * Without it, the one master whose habits are closest to an average club player wins for
   * a large share of all users.
   */
  bias: number;
}

export interface MastersFile {
  masters: Master[];
  /** 101 quantiles of the balanced score over every pool player's top five masters, for the match %. */
  matchQuantiles: number[];
}

export interface MasterMatch {
  master: Master;
  /** Balanced score used for ranking. */
  score: number;
  /** 0..1: share of pool players' top-five matches this pair beats. */
  match: number;
}

/** Shown match %, 40..98: a typical #1 lands in the 70s-80s and only standout pairs reach the 90s. */
export const matchPercent = (match: number) => Math.round(40 + 58 * match);

export function balancedScore(p: Profile, m: Master, ref = reference as Reference): number {
  const raw = rawScore(categorySimilarity(p, m.profile, ref));
  return (raw - m.mean) / (m.sd || 1) + m.bias;
}

export function rankMasters(p: Profile, file: MastersFile, ref = reference as Reference): MasterMatch[] {
  return file.masters
    .map((master) => {
      const score = balancedScore(p, master, ref);
      return { master, score, match: percentile(score, file.matchQuantiles) };
    })
    .sort((a, b) => b.score - a.score);
}
