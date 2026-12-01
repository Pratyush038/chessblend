// Rough UTC offsets (hours) by country, used to turn UTC game times into a player's local hour.
// Neither Chess.com nor Lichess exposes a player's timezone, so country is the best public signal.
// Multi-timezone countries use their most populous zone. Unknown countries fall back to UTC.
const OFFSETS: Record<string, number> = {
  IN: 5.5, PK: 5, BD: 6, LK: 5.5, NP: 5.75, AF: 4.5, IR: 3.5,
  US: -5, CA: -5, MX: -6, BR: -3, AR: -3, CL: -3, CO: -5, PE: -5, VE: -4, EC: -5, UY: -3, PY: -3, BO: -4, CU: -5,
  GB: 0, IE: 0, PT: 0, IS: 0, MA: 1, NG: 1, DZ: 1, TN: 1,
  FR: 1, DE: 1, ES: 1, IT: 1, NL: 1, BE: 1, CH: 1, AT: 1, PL: 1, CZ: 1, SK: 1, HU: 1, SE: 1, NO: 1, DK: 1,
  HR: 1, RS: 1, SI: 1, BA: 1, ME: 1, MK: 1, AL: 1, LU: 1,
  GR: 2, RO: 2, BG: 2, UA: 2, FI: 2, EE: 2, LV: 2, LT: 2, MD: 2, IL: 2, EG: 2, ZA: 2, CY: 2, LB: 2, JO: 3,
  RU: 3, TR: 3, BY: 3, SA: 3, IQ: 3, KE: 3, ET: 3, QA: 3, KW: 3, AE: 4, OM: 4, AZ: 4, AM: 4, GE: 4,
  UZ: 5, KZ: 5, KG: 6, MN: 8, CN: 8, HK: 8, TW: 8, SG: 8, MY: 8, PH: 8, ID: 7, TH: 7, VN: 7, MM: 6.5,
  JP: 9, KR: 9, AU: 10, NZ: 12,
};

export function utcOffsetForCountry(iso?: string): number {
  return iso ? (OFFSETS[iso.toUpperCase()] ?? 0) : 0;
}
