export interface TIDBSegment {
  start_ms: number;
  end_ms: number;
  start_sec: number;
  end_sec: number;
  confidence: number;
  submission_count: number;
}

export interface TIDBSegments {
  imdb_id: string;
  season: number;
  episode: number;
  intro: TIDBSegment | null;
  recap: TIDBSegment | null;
  outro: TIDBSegment | null;
}

export async function getTIDBSegments(
  imdbId: string,
  season: number,
  episode: number
): Promise<TIDBSegments | null> {
  try {
    const appUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const url = `${appUrl}/api/tidb?imdb_id=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}`;
    console.log(`[TIDB] Fetching from proxy: ${url}`);
    const res = await fetch(url, {
      cache: "no-store",
    });

    if (!res.ok) {
      if (res.status === 404) {
        console.log(`[TIDB] No segments found for ${imdbId} S${season}E${episode}`);
        return null;
      }
      console.warn(`[TIDB] API error: ${res.status}`, await res.text());
      return null;
    }

    const data = await res.json();
    console.log(`[TIDB] Found segments for ${imdbId} S${season}E${episode}:`, data);
    return data;
  } catch (error) {
    console.error("[TIDB] Failed to fetch segments:", error);
    return null;
  }
}
