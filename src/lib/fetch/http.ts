// Both APIs ask for a descriptive User-Agent; Lichess returns 404 to generic ones.
export const USER_AGENT = "ChessBlend/0.1";

export async function getJson<T>(url: string, init: RequestInit = {}, retries = 2): Promise<T | null> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { "User-Agent": USER_AGENT, ...(init.headers ?? {}) },
      cache: "no-store",
    });
    if (res.status === 404 || res.status === 410) return null;
    if (res.ok) return (await res.json()) as T;
    // 429 / 5xx: back off and retry a couple of times.
    if (attempt >= retries) throw new Error(`HTTP ${res.status} for ${url}`);
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1) * (res.status === 429 ? 30 : 1)));
  }
}
