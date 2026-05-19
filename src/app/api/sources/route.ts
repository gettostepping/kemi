import { NextRequest, NextResponse } from "next/server";

function buildProxyUrl(apiBase: string, sourceUrl: string, referer: string): string {
  let origin = referer;
  try {
    origin = new URL(referer).origin;
  } catch {
    /* keep referer as origin */
  }
  const headers = JSON.stringify({ Referer: referer, Origin: origin });
  return `${apiBase}/api/proxy?url=${encodeURIComponent(sourceUrl)}&headers=${encodeURIComponent(headers)}`;
}

function pickBestSource(sources: any[]): any {
  // Prefer highest quality m3u8
  const m3u8s = sources.filter((s) => s.url?.includes(".m3u8") || s.isM3u8);
  if (m3u8s.length > 0) return m3u8s[m3u8s.length - 1]; // last = highest quality
  return sources[0];
}

export async function GET(req: NextRequest) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "") ?? "";
  if (!apiBase) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_API_URL is not configured" },
      { status: 500 },
    );
  }

  const { searchParams } = req.nextUrl;
  const episodeId = searchParams.get("episodeId");
  const version = (searchParams.get("version") || "sub") as "sub" | "dub";
  const mediaTitle = searchParams.get("title");
  const epNumberStr = searchParams.get("epNumber");
  const epNumber = epNumberStr ? parseInt(epNumberStr, 10) : null;
  const isAnimeParam = searchParams.get("isAnime");
  const isAnime = isAnimeParam === "true";

  if (!episodeId) {
    return NextResponse.json({ error: "Missing episodeId" }, { status: 400 });
  }

  let sourcesData: any = null;

  // ── Anime Sources (only if isAnime=true) ───────────────────────────────────
  if (isAnime) {
    // ── 1. AnimePahe direct ─────────────────────────────────────────────────────
    if (episodeId.startsWith("pahe-")) {
      console.log(`[Sources API] AnimePahe direct | ${episodeId} version=${version}`);
      try {
        const res = await fetch(
          `${apiBase}/api/animepahe/sources/${episodeId}?version=${version}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const d = await res.json();
          if (d.data?.sources?.length > 0) {
            sourcesData = d;
            console.log(`[Sources API] ✓ AnimePahe direct OK`);
          }
        }
      } catch (e) {
        console.warn("[Sources API] AnimePahe direct error:", e);
      }
    }

    // ── 2. AnimePahe via title + episode number lookup ──────────────────────────
    if (!sourcesData && mediaTitle && epNumber != null) {
      console.log(`[Sources API] AnimePahe title lookup | "${mediaTitle}" ep ${epNumber}`);
      try {
        const searchRes = await fetch(
          `${apiBase}/api/animepahe/anime/search?q=${encodeURIComponent(mediaTitle)}`,
          { cache: "no-store" },
        );
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          const exactMatch = searchData.data?.find(
            (item: any) => item.name.toLowerCase() === mediaTitle.toLowerCase(),
          );
          if (exactMatch?.id) {
            console.log(`[Sources API] AnimePahe matched "${exactMatch.name}" (${exactMatch.id})`);
            const epRes = await fetch(
              `${apiBase}/api/animepahe/anime/${exactMatch.id}/episodes`,
              { cache: "no-store" },
            );
            if (epRes.ok) {
              const epData = await epRes.json();
              const paheEp = epData.data?.find(
                (ep: any) => ep.episodeNumber === epNumber,
              );
              if (paheEp?.episodeId) {
                console.log(`[Sources API] Trying AnimePahe source | ${paheEp.episodeId}`);
                const srcRes = await fetch(
                  `${apiBase}/api/animepahe/sources/${paheEp.episodeId}?version=${version}`,
                  { cache: "no-store" },
                );
                if (srcRes.ok) {
                  const d = await srcRes.json();
                  if (d.data?.sources?.length > 0) {
                    sourcesData = d;
                    console.log(`[Sources API] ✓ AnimePahe title-lookup OK`);
                  }
                }
              } else {
                console.warn(`[Sources API] AnimePahe: no ep matching number ${epNumber}`);
              }
            }
          } else {
            console.log(`[Sources API] AnimePahe: no exact match for "${mediaTitle}"`);
          }
        }
      } catch (e) {
        console.warn("[Sources API] AnimePahe title-lookup error:", e);
      }
    }

    // ── 3. Kaido fallback ───────────────────────────────────────────────────────
    if (!sourcesData) {
      console.log(`[Sources API] Trying Kaido | ${episodeId}`);
      try {
        const res = await fetch(
          `${apiBase}/api/kaido/sources/${episodeId}?version=${version}&server=vidcloud`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const d = await res.json();
          if (d.data?.sources?.length > 0) {
            sourcesData = d;
            console.log(`[Sources API] ✓ Kaido OK`);
          }
        }
      } catch (e) {
        console.warn("[Sources API] Kaido error:", e);
      }
    }

    // ── 4. HiAnime fallback ─────────────────────────────────────────────────────
    if (!sourcesData) {
      console.log(`[Sources API] Trying HiAnime | ${episodeId}`);
      try {
        const res = await fetch(
          `${apiBase}/api/hianime/sources/${episodeId}?server=hd-1&version=${version}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const d = await res.json();
          if (d.data?.sources?.length > 0) {
            sourcesData = d;
            console.log(`[Sources API] ✓ HiAnime OK`);
          }
        }
      } catch (e) {
        console.warn("[Sources API] HiAnime error:", e);
      }
    }
  }

  // ── Movies/TV Sources (only if isAnime=false or not specified) ───────────────
  if (!isAnime) {
    // ── 5. FlixHQ fallback ──────────────────────────────────────────────────────
    if (!sourcesData) {
      console.log(`[Sources API] Trying FlixHQ | ${episodeId}`);
      try {
        const res = await fetch(`${apiBase}/api/flixhq/sources/${episodeId}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const d = await res.json();
          if (d?.sources?.length > 0 || d?.data?.sources?.length > 0) {
            sourcesData = d;
            console.log(`[Sources API] ✓ FlixHQ OK`);
          }
        }
      } catch (e) {
        console.warn("[Sources API] FlixHQ error:", e);
      }
    }
  }

  // ── Build response ──────────────────────────────────────────────────────────
  if (!sourcesData) {
    console.error(`[Sources API] ✗ All sources exhausted for episodeId=${episodeId}`);
    return NextResponse.json({ error: "No sources found" }, { status: 404 });
  }

  const sourceMap = sourcesData.data || sourcesData;
  const sources: any[] = sourceMap?.sources || [];

  if (sources.length === 0) {
    return NextResponse.json({ error: "Empty sources list" }, { status: 404 });
  }

  const best = pickBestSource(sources);
  const referer =
    sourcesData.headers?.Referer ||
    sourcesData.data?.headers?.Referer ||
    "https://kwik.si/";

  if (
    best.isEmbed ||
    (best.url?.startsWith("http") && !best.url.includes(".m3u8") && !best.isM3u8)
  ) {
    return NextResponse.json({
      embedUrl: best.url,
      quality: best.quality ?? "embed",
      subtitles: sourceMap?.subtitles ?? [],
    });
  }

  const proxyUrl = buildProxyUrl(apiBase, best.url, referer);

  return NextResponse.json({
    proxyUrl,
    quality: best.quality ?? null,
    subtitles: sourceMap?.subtitles ?? [],
  });
}
