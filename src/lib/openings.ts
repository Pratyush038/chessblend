// Collapse full opening names into a family ("Sicilian Defense: Najdorf, 6.Bg5" -> "Sicilian Defense")
// so Chess.com slugs and Lichess names land on the same key.

const FAMILY_END = new Set(["defense", "defence", "opening", "game", "gambit", "attack", "system", "countergambit"]);

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** From a free-text opening name (Lichess style, or a de-slugged Chess.com name). */
export function openingFamily(name: string): string {
  const head = name.split(/[:,]/)[0].replace(/['’]/g, "").replace(/\s+/g, " ").trim();
  const words = head.split(" ");
  const out: string[] = [];
  for (const w of words) {
    if (/^\d|^\.\.\./.test(w)) break; // move numbers start the variation in Chess.com slugs
    out.push(w);
    if (FAMILY_END.has(w.toLowerCase()) && out.length >= 2) break;
  }
  const family = titleCase((out.length ? out : words.slice(0, 2)).join(" ").toLowerCase());
  return family ? possessive(family) : "Unknown";
}

// Chess.com slugs have no apostrophes ("Kings-Indian-Defense"), so put them back for display.
// openingKey() strips them again, so matching across platforms is unaffected.
const POSSESSIVE = /\b(Alekhine|Queen|King|Bishop|Petrov|Bird|Owen|Larsen|Philidor|Nimzowitsch|Anderssen|Van Geet|Mieses|Barnes|Amar|Ware|Clemenz|Grob|Englund|Hippopotamus)s\b/g;

export function possessive(name: string): string {
  return name.replace(POSSESSIVE, "$1's");
}

/** Chess.com gives "https://www.chess.com/openings/Scandinavian-Defense-Modern-Variation-4.Bc4". */
export function openingFromChessComUrl(url?: string): string {
  if (!url) return "Unknown";
  const slug = decodeURIComponent(url.split("/openings/")[1] ?? "");
  if (!slug || slug.toLowerCase() === "undefined") return "Unknown";
  return openingFamily(slug.replace(/-/g, " "));
}

/**
 * Stable key for comparing families across platforms. A trailing "Opening" or "Game" is dropped
 * because the sites disagree on it: Chess.com "Ruy Lopez Opening" vs Lichess "Ruy Lopez", and
 * Chess.com "Queens Pawn Opening" vs Lichess "Queen's Pawn Game".
 */
export function openingKey(family: string): string {
  return family.toLowerCase().replace(/[^a-z ]/g, "").replace(/defence/g, "defense").replace(/\s+/g, " ").trim()
    .replace(/ (opening|game)$/, "");
}
