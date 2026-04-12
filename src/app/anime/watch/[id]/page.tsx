import ClientPlayer from "@/components/ClientPlayer";
import Link from "next/link";
import { ArrowLeft, Calendar, Star, Info } from "lucide-react";
import Image from "next/image";
import EpisodeSelector from "@/components/EpisodeSelector";
import CastCarousel from "@/components/CastCarousel";

export default async function AnimeWatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const epQuery = resolvedSearchParams?.ep as string | undefined;
  const version = (resolvedSearchParams?.version as "sub" | "dub") || "sub";

  const mediaId = decodeURIComponent(id);

  try {
    let media: any = {};

    console.log(
      `[Anime Watch] mediaId=${mediaId} episodeId=${epQuery ?? "none"} version=${version}`,
    );

    // Try Kaido first, then fall back to HiAnime
    let animeData: any = null;

    const kaidoRes = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}`,
      { cache: "no-store" },
    );
    if (kaidoRes.ok) {
      const d = await kaidoRes.json();
      if (d.data && d.data.name) animeData = d.data;
    }

    if (!animeData) {
      // Fallback: HiAnime
      const hiRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/hianime/anime/${mediaId}`,
        { cache: "no-store" },
      );
      if (hiRes.ok) {
        const d = await hiRes.json();
        if (d.data && d.data.name) animeData = d.data;
      }
    }

    if (!animeData)
      throw new Error(`Failed to fetch anime info for ID: ${mediaId}`);

    media = {
      ...animeData,
      id: mediaId,
      title: animeData.name,
      posterImage: animeData.posterImage,
      description: animeData.synopsis || animeData.description,
      type: animeData.type || "TV",
      quality: "HD",
    };

    // Fetch episodes — try AnimePahe first (search by title), fall back to Kaido/HiAnime
    try {
      let paheAnimeId: string | null = null;

      // Search AnimePahe by title to get the UUID
      console.log(`[AnimePahe] Searching for: "${animeData.name}"`);
      const paheSearchRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/animepahe/anime/search?q=${encodeURIComponent(animeData.name)}`,
        { cache: "no-store" },
      );
      if (paheSearchRes.ok) {
        const paheSearchData = await paheSearchRes.json();
        if (paheSearchData.data?.length > 0) {
          const exactMatch = paheSearchData.data.find(
            (item: any) =>
              item.name.toLowerCase() === animeData.name.toLowerCase(),
          );
          const bestMatch = exactMatch || paheSearchData.data[0];
          if (bestMatch?.id) {
            paheAnimeId = bestMatch.id;
            console.log(
              `[AnimePahe] Matched "${bestMatch.name}" → UUID: ${bestMatch.id}${exactMatch ? " (exact)" : " (fuzzy)"}`,
            );
          }
        } else {
          console.warn(
            `[AnimePahe] No search results for "${animeData.name}"`,
          );
        }
      } else {
        console.warn(
          `[AnimePahe] Search request failed: ${paheSearchRes.status}`,
        );
      }

      if (paheAnimeId) {
        const paheEpRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/animepahe/anime/${paheAnimeId}/episodes`,
          { cache: "no-store" },
        );
        if (paheEpRes.ok) {
          const paheEpData = await paheEpRes.json();
          if (paheEpData.data?.length > 0) {
            media.episodes = paheEpData.data.map((ep: any) => ({
              ...ep,
              season: 1,
              seasonNumber: 1,
              title: ep.title || `Episode ${ep.episodeNumber}`,
              id: ep.episodeId,
              image: ep.thumbnail || null,
            }));
          }
        }
      } else {
        console.log("[AnimePahe] No match found, skipping episode fetch");
      }
    } catch (paheErr) {
      console.warn("AnimePahe episode fetch failed, using fallback");
    }

    // If episodes are still missing, try Kaido/HiAnime episode endpoints
    if (!media.episodes || media.episodes.length === 0) {
      console.log("[Anime Watch] Episodes missing, fetching from Kaido/HiAnime");

      const epsRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}/episodes`,
        { cache: "no-store" },
      );
      if (epsRes.ok) {
        const epsData = await epsRes.json();
        if (epsData.data && epsData.data.length > 0) {
          media.episodes = epsData.data;
        }
      }

      if (!media.episodes || media.episodes.length === 0) {
        const hiEpsRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/hianime/anime/${mediaId}/episodes`,
          { cache: "no-store" },
        );
        if (hiEpsRes.ok) {
          const hiEpsData = await hiEpsRes.json();
          if (hiEpsData.data && hiEpsData.data.length > 0) {
            media.episodes = hiEpsData.data;
          }
        }
      }
    }

    // Determine the episode ID to stream
    let episodeId = epQuery;
    let defaultEpisodesList = media.episodes;

    if (!episodeId && defaultEpisodesList && defaultEpisodesList.length > 0) {
      episodeId = defaultEpisodesList[0].episodeId || defaultEpisodesList[0].id;
    }

    if (!episodeId) {
      return (
        <div className="w-full min-h-screen flex items-center justify-center bg-[#0a0a0a] text-white font-sans">
          <h1 className="text-xl opacity-75">
            No streams available for this title.
          </h1>
        </div>
      );
    }

    // Resolve the current episode's number (used by ClientPlayer for AnimePahe title-lookup)
    const currentEpEntry = defaultEpisodesList?.find(
      (ep: any) => (ep.episodeId || ep.id) === episodeId,
    );
    const currentEpNumber: number =
      currentEpEntry?.episodeNumber ?? currentEpEntry?.number ?? 1;
    const currentSeason: number =
      currentEpEntry?.seasonNumber ?? currentEpEntry?.season ?? 1;
    const mediaTitle: string = media.title || media.name || "";
    const bgImage = media.cover || media.image || media.posterImage;

    return (
      <main className="bg-[#050505] w-full min-h-screen text-white font-sans relative selection:bg-indigo-500/30">
        {/* Immersive Blur Background */}
        {bgImage && (
          <div className="absolute top-0 left-0 w-full h-[70vh] overflow-hidden -z-10 opacity-30 pointer-events-none">
            <Image
              src={bgImage}
              alt="Background"
              fill
              className="object-cover blur-3xl scale-125 saturate-[1.5]"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/10 via-[#050505]/60 to-[#050505]"></div>
          </div>
        )}

        {/* Navbar/Header */}
        <div className="relative z-10 sticky top-0 bg-[#050505]/80 backdrop-blur-xl border-b border-white/5 px-4 sm:px-8 py-4 flex items-center gap-4 transition-all">
          <Link
            href="/anime"
            className="group flex items-center gap-2 text-white/70 hover:text-white transition-colors"
          >
            <div className="p-2 bg-white/5 rounded-full group-hover:bg-white/10 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </div>
            <span className="font-medium hidden sm:block">Back to Anime</span>
          </Link>
          <div className="w-[1px] h-6 bg-white/10 mx-2 hidden sm:block"></div>
          <span className="font-semibold text-lg line-clamp-1">
            {media.title || media.name}
          </span>
        </div>

        {/* Main Content Grid */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 layout-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-start gap-8">
            {/* Video & Info Section */}
            <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6">
              {/* Video Player — sources fetched client-side to avoid token expiry */}
              <div className="w-full bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-white/10">
                <ClientPlayer
                  episodeId={episodeId}
                  version={version}
                  mediaTitle={mediaTitle}
                  epNumber={currentEpNumber}
                  title={media.title || media.name || "Video Stream"}
                  mediaInfo={{
                    id: mediaId,
                    name: media.title || media.name,
                    posterImage: media.posterImage || media.image,
                    type: media.type,
                    quality: media.quality,
                    episodeId: episodeId,
                    isAnime: true,
                    season: currentSeason,
                    episode: currentEpNumber,
                  }}
                  episodes={media.episodes?.map((ep: any) => ({
                    id: ep.episodeId || ep.id,
                    number: ep.episodeNumber || ep.number,
                    title: ep.title,
                  }))}
                  className="relative w-full aspect-video"
                />
              </div>

              {/* Info Section */}
              <div className="flex flex-col md:flex-row gap-8 mt-2 lg:mt-6">
                {/* Poster */}
                {media.image && (
                  <div className="hidden md:block flex-shrink-0 w-48 rounded-xl overflow-hidden self-start border border-white/10 shadow-lg shadow-black/50 ring-1 ring-white/5 relative group">
                    <Image
                      src={media.image}
                      alt={media.title || "Poster"}
                      width={192}
                      height={288}
                      className="w-full h-auto object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-xl pointer-events-none"></div>
                  </div>
                )}

                {/* Details */}
                <div className="flex-1 flex flex-col gap-5">
                  <div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-3">
                      {media.title || media.name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-white/60">
                      {media.quality && (
                        <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold uppercase tracking-wider text-xs">
                          {media.quality}
                        </span>
                      )}
                      {media.type && (
                        <span className="px-2 py-0.5 rounded bg-white/10 border border-white/5 text-white/80">
                          {media.type}
                        </span>
                      )}
                      {media.releaseDate && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4" />
                          <span>{media.releaseDate}</span>
                        </div>
                      )}
                      {media.rating && (
                        <div className="flex items-center gap-1.5 text-yellow-500/90">
                          <Star className="w-4 h-4 fill-current" />
                          <span>{media.rating}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {media.description && (
                    <div className="text-white/70 text-base leading-relaxed max-w-4xl">
                      {media.description}
                    </div>
                  )}

                  {/* Additional Metadata */}
                  {media.genres && media.genres.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 text-sm">
                      <div>
                        <span className="text-white/40 block mb-1 font-semibold uppercase tracking-wider text-xs">
                          Genres
                        </span>
                        <span className="text-white/90">
                          {media.genres.join(", ")}
                        </span>
                      </div>
                      {media.studios && (
                        <div>
                          <span className="text-white/40 block mb-1 font-semibold uppercase tracking-wider text-xs">
                            Studios
                          </span>
                          <span className="text-white/90">
                            {media.studios.join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Episodes Sidebar */}
            {defaultEpisodesList && (
              <div className="lg:col-span-4 xl:col-span-3 h-full">
                <EpisodeSelector
                  episodes={defaultEpisodesList}
                  currentEpisodeId={episodeId}
                  mediaId={mediaId}
                  basePath="/anime/watch"
                />
              </div>
            )}
          </div>
        </div>

        {/* Cast Section */}
        {media.casts && media.casts.length > 0 && (
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <CastCarousel casts={media.casts} />
          </div>
        )}
      </main>
    );
  } catch (error) {
    console.error(error);
    return (
      <div className="w-full min-h-screen flex flex-col items-center justify-center bg-[#050505] text-white p-6">
        <div className="p-4 rounded-full bg-red-500/10 mb-4">
          <Info className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-2xl font-bold mb-2">Error loading stream</h1>
        <p className="text-white/50 max-w-md text-center bg-black/50 p-4 border border-red-500/50 rounded font-mono mt-4 text-sm w-full break-all">
          {(error as Error)?.message || String(error)}
        </p>
        <p className="text-white/50 max-w-md text-center mt-4">
          Ensure the Kenjitsu API is running or try refreshing the page.
        </p>
        <Link
          href="/anime"
          className="mt-8 px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-colors"
        >
          Return to Anime
        </Link>
      </div>
    );
  }
}
