// Geoapify-backed geocoding helpers used to auto-tag address/lat/lng onto
// media and place/province docs when contributors upload photos or videos.

export interface GeocodeResult {
  formatted: string;
  lat: number;
  lng: number;
}

const KEY = import.meta.env.VITE_GEOAPIFY_KEY ?? "";

// §2.1 — filler words that add noise to geocoding queries without helping
// match a real place (e.g. "the mighty Victoria Falls" -> "Victoria Falls").
const FILLER_WORDS = new Set([
  "the", "a", "an", "mighty", "beautiful", "amazing", "stunning", "gorgeous",
  "lovely", "scenic", "breathtaking", "wonderful", "incredible", "view",
  "views", "of", "at", "in", "near", "sunset", "sunrise", "my", "our",
]);

/**
 * Pull out the quoted phrase in a caption if there is one (e.g. 'Sunset at
 * "Victoria Falls" today' -> "Victoria Falls"), otherwise fall back to the
 * text before the first comma (e.g. "Livingstone, near the falls" ->
 * "Livingstone"). This is a much more precise geocoding candidate than the
 * raw caption, since captions are often full sentences, not place names.
 * Returns null if neither pattern yields anything meaningful.
 */
export function extractLikelyPlaceName(text: string): string | null {
  const quoted = text.match(/["“']([^"”']+)["”']/);
  if (quoted && quoted[1].trim()) return quoted[1].trim();
  const beforeComma = text.split(",")[0]?.trim();
  return beforeComma ? beforeComma : null;
}

/**
 * Strip filler/descriptive words from a caption so the remaining text is a
 * cleaner geocoding candidate (e.g. "the mighty Victoria Falls" -> "Victoria Falls").
 * Returns null if stripping leaves nothing meaningful.
 */
export function stripFillerWords(text: string): string | null {
  const cleaned = text
    .split(/\s+/)
    .filter((w) => w && !FILLER_WORDS.has(w.toLowerCase().replace(/[^\w]/g, "")))
    .join(" ")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Geocode a free-text query (e.g. a caption, place name, or "{province}, Zambia").
 * Returns null if the key is missing, the query is empty, or no match is found.
 */
export async function geocodeText(text: string): Promise<GeocodeResult | null> {
  const q = text.trim();
  if (!q || !KEY) return null;
  try {
    const url =
      `https://api.geoapify.com/v1/geocode/search` +
      `?text=${encodeURIComponent(q)}&apiKey=${KEY}&filter=countrycode:zm&limit=1`;
    const res = await fetch(url);
    const data = await res.json();
    const f = (data.features ?? [])[0];
    if (!f) return null;
    return {
      formatted: f.properties.formatted as string,
      lat: f.geometry.coordinates[1] as number,
      lng: f.geometry.coordinates[0] as number,
    };
  } catch {
    return null;
  }
}

/**
 * Try each candidate string in order (e.g. caption → placeSlug → province)
 * and return the first successful geocode. Returns null if all fail or
 * candidates is empty.
 */
export async function geocodeWithFallback(candidates: (string | undefined)[]): Promise<GeocodeResult | null> {
  for (const c of candidates) {
    if (!c || !c.trim()) continue;
    const result = await geocodeText(c);
    if (result) return result;
  }
  return null;
}

/**
 * §ViewOnMap — reverse-geocode a lat/lng into a country name via Geoapify.
 * Used to detect when a guest's device location falls outside Zambia so the
 * "View on Map" popup can call that out instead of assuming local travel
 * context. Returns null if the key is missing or the lookup fails.
 */
export async function reverseGeocodeCountry(lat: number, lng: number): Promise<string | null> {
  if (!KEY) return null;
  try {
    const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${KEY}`;
    const res = await fetch(url);
    const data = await res.json();
    const f = (data.features ?? [])[0];
    return f?.properties?.country ?? null;
  } catch {
    return null;
  }
}
