// Showcase clips, self-hosted (were signed Streamable CDN links with an
// expiry). Keys stay the Streamable page URLs other code refers to.
// Each clip has two encodes in public/videos/showcase: 540p with sound for
// the players, and a small silent one for the home hero cards (≤165px wide).
const IDS = ["a69bm3", "30ffri", "e25yp1", "e3xzs4"];

export const SHOWCASE_MP4S: Record<string, string> = Object.fromEntries(
  IDS.map((id) => [`https://streamable.com/${id}`, `/videos/showcase/${id}.mp4`]),
);

export const SHOWCASE_HERO_MP4S: string[] = IDS.map((id) => `/videos/showcase/${id}-sm.mp4`);
