import Player from "@/components/Player";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock, Star, Info } from "lucide-react";
import Image from "next/image";
import EpisodeSelector from "@/components/EpisodeSelector";

export default async function WatchPage(
    { params, searchParams }: { params: Promise<{ id: string }>, searchParams: Promise<{ [key: string]: string | string[] | undefined }> }
) {
    const { id } = await params;
    const resolvedSearchParams = await searchParams;
    const epQuery = resolvedSearchParams?.ep as string | undefined;

    const mediaId = decodeURIComponent(id);

    try {
        const isAnimeUrl = !mediaId.startsWith('movie/') && !mediaId.startsWith('tv/') && !mediaId.startsWith('movie-') && !mediaId.startsWith('tv-');
        let media: any = {};

        // 1. Fetch Media Info
        if (isAnimeUrl) {
            // Try Kaido first, then fall back to HiAnime
            let animeData: any = null;

            const kaidoRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}`, { cache: 'no-store' });
            if (kaidoRes.ok) {
                const d = await kaidoRes.json();
                if (d.data && d.data.name) animeData = d.data;
            }

            if (!animeData) {
                // Fallback: HiAnime
                const hiRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hianime/anime/${mediaId}`, { cache: 'no-store' });
                if (hiRes.ok) {
                    const d = await hiRes.json();
                    if (d.data && d.data.name) animeData = d.data;
                }
            }

            if (!animeData) throw new Error(`Failed to fetch anime info for ID: ${mediaId}`);

            media = {
                ...animeData,
                id: mediaId,
                title: animeData.name,
                posterImage: animeData.posterImage,
                description: animeData.synopsis || animeData.description,
                type: animeData.type || "TV",
                quality: "HD"
            };

            // Fetch episodes — try Kaido first, then HiAnime
            try {
                let epData: any = null;
                const kaidoEpRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}/episodes`);
                if (kaidoEpRes.ok) {
                    const d = await kaidoEpRes.json();
                    if (d.data && d.data.length > 0) epData = d;
                }

                if (!epData) {
                    const hiEpRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hianime/anime/${mediaId}/episodes`);
                    if (hiEpRes.ok) epData = await hiEpRes.json();
                }

                if (epData?.data) {
                    media.episodes = epData.data.map((ep: any) => ({
                        ...ep,
                        season: 1,
                        seasonNumber: 1,
                        title: ep.title || `Episode ${ep.episodeNumber}`,
                        id: ep.episodeId
                    }));
                }
            } catch (e) {
                console.warn("Anime episodes fetch failed", e);
            }
        } else {
            const infoRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/media/${mediaId}`, {
                cache: 'no-store'
            });
            if (!infoRes.ok) throw new Error("Failed to fetch media info");

            const infoData = await infoRes.json();
            media = infoData.data || infoData;

            // Attempt TMDB merge
            try {
                const apiKey = process.env.TMDB_API_KEY;
                if (apiKey) {
                    const title = media.title || media.name;
                    const type = media.type || 'Movie';
                    const isTvShow = type.toLowerCase() === 'tv series' || type.toLowerCase() === 'tv';
                    const tmdbType = isTvShow ? 'tv' : 'movie';

                    let yearQuery = '';
                    if (media.releaseDate) {
                        const match = media.releaseDate.match(/\d{4}/);
                        if (match) yearQuery = `&year=${match[0]}`;
                    }

                    const appUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
                    const internalRes = await fetch(`${appUrl}/api/tmdb/metadata?title=${encodeURIComponent(title)}&type=${encodeURIComponent(type)}${yearQuery}`);

                    if (internalRes.ok) {
                        const internalData = await internalRes.json();
                        if (internalData.data) {
                            media = {
                                ...media,
                                id: media.id,
                                title: internalData.data.title,
                                description: internalData.data.synopsis || media.description,
                                cover: internalData.data.cover || media.cover,
                                image: internalData.data.image || media.image,
                                posterImage: internalData.data.posterImage || media.posterImage,
                                rating: internalData.data.rating || media.rating,
                                releaseDate: internalData.data.releaseDate || media.releaseDate,
                                duration: internalData.data.duration || media.duration,
                                genres: internalData.data.genre?.length ? internalData.data.genre : media.genres,
                                casts: internalData.data.casts?.length ? internalData.data.casts : media.casts,
                                production: internalData.data.production || media.production,
                                tmdbEpisodes: internalData.data.tmdbEpisodes
                            };
                        }
                    }
                }
            } catch (tmdbErr) {
                console.warn("TMDB fetch failed, falling back to FlixHQ data");
            }

            // Apply TMDB Episode Metadata Merge
            const isTvShow = media.type === "TV Series" || media.type === "TV";
            
            let eps = infoData.providerEpisodes || infoData.episodes || media.episodes || media.providerEpisodes;
            
            if (isTvShow && media.tmdbEpisodes) {
                const enrichEpisodes = (epList: any[]) => {
                    if (!epList) return epList;
                    return epList.map(ep => {
                        let sMatch = ep.seasonNumber !== undefined ? ep.seasonNumber : ep.season;
                        if (sMatch === undefined) sMatch = (ep.title?.match(/Season (\d+)/i) || [])[1];

                        let eMatch = ep.episodeNumber !== undefined ? ep.episodeNumber : ep.number;
                        if (eMatch === undefined) eMatch = (ep.title?.match(/Ep (\d+)/i) || ep.title?.match(/Episode (\d+)/i) || [])[1];

                        const sNum = Number(sMatch);
                        const eNum = Number(eMatch);

                        if (!isNaN(sNum) && !isNaN(eNum)) {
                            const tmdbEp = media.tmdbEpisodes.find((te: any) => te.season === sNum && te.number === eNum);
                            if (tmdbEp) {
                                return {
                                    ...ep,
                                    seasonNumber: sNum,
                                    episodeNumber: eNum,
                                    title: `E${tmdbEp.number}: ${tmdbEp.title}`,
                                    description: tmdbEp.description || ep.description,
                                    image: tmdbEp.image || ep.image
                                };
                            }
                        }
                        return ep;
                    });
                };

                eps = enrichEpisodes(eps);
            }
            media.episodes = eps;
        }

        // Determine the episode ID to stream
        let episodeId = epQuery;
        const isTvShow = media.type === "TV Series" || media.type === "TV" || media.type === "Anime";
        let defaultEpisodesList = media.episodes;

        if (!episodeId && defaultEpisodesList && defaultEpisodesList.length > 0) {
            episodeId = defaultEpisodesList[0].episodeId || defaultEpisodesList[0].id;
        }

        if (!episodeId && isTvShow) {
            return (
                <div className="w-full min-h-screen flex items-center justify-center bg-[#0a0a0a] text-white font-sans">
                    <h1 className="text-xl opacity-75">No streams available for this title.</h1>
                </div>
            );
        }

        // 2. Fetch Sources for the episode
        let proxyUrl = "";
        let sourceMap = null;

        if (episodeId) {
            // Try Kaido sources first (vidcloud), then fall back to HiAnime (hd-1)
            let sourcesData: any = null;

            if (isAnimeUrl) {
                const kaidoSrcRes = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/kaido/sources/${episodeId}?version=sub&server=vidcloud`,
                    { cache: 'no-store' }
                );
                if (kaidoSrcRes.ok) {
                    const d = await kaidoSrcRes.json();
                    if (d.data?.sources?.length > 0) sourcesData = d;
                }

                if (!sourcesData) {
                    const hiSrcRes = await fetch(
                        `${process.env.NEXT_PUBLIC_API_URL}/api/hianime/sources/${episodeId}?server=hd-1&version=sub`,
                        { cache: 'no-store' }
                    );
                    if (hiSrcRes.ok) {
                        const d = await hiSrcRes.json();
                        if (d.data?.sources?.length > 0) sourcesData = d;
                    }
                }
            } else {
                // Try vidcloud first, then fallback to other servers
                const servers = ['upcloud', 'vidcloud', 'akcloud'];
                console.log('[WatchPage] Trying servers:', servers);
                for (const server of servers) {
                    console.log(`[WatchPage] Trying server: ${server}`);
                    const flixRes = await fetch(
                        `${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/sources/${episodeId}?server=${server}`,
                        { cache: 'no-store' }
                    );
                    console.log(`[WatchPage] ${server} response status:`, flixRes.status);
                    if (flixRes.ok) {
                        const d = await flixRes.json();
                        console.log(`[WatchPage] ${server} sources count:`, d.data?.sources?.length);
                        if (d.data?.sources?.length > 0) {
                            sourcesData = d;
                            
                            // Try to fetch the proxy URL to see if it works
                            const m3u8Source = d.data.sources.find((s: any) => s.url.includes('.m3u8')) || d.data.sources[0];
                            const referer = d.headers?.Referer || "https://streameeeeee.site/";
                            const testProxyUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/proxy?url=${encodeURIComponent(m3u8Source.url)}&referer=${encodeURIComponent(referer)}`;
                            
                            console.log(`[WatchPage] Testing proxy for ${server}`);
                            const proxyTest = await fetch(testProxyUrl, { method: 'HEAD' });
                            console.log(`[WatchPage] Proxy test for ${server}:`, proxyTest.status);
                            
                            if (proxyTest.ok) {
                                console.log(`[WatchPage] Successfully got sources from ${server}`);
                                break;
                            } else {
                                console.log(`[WatchPage] Proxy failed for ${server}, trying next server`);
                                sourcesData = null; // Reset to try next server
                            }
                        }
                    }
                }
            }

            if (sourcesData) {
                sourceMap = sourcesData.data || sourcesData;

                if (sourceMap && sourceMap.sources && sourceMap.sources.length > 0) {
                    const m3u8Source = sourceMap.sources.find((s: any) => s.url.includes('.m3u8')) || sourceMap.sources[0];
                    const referer = sourcesData.headers?.Referer || (isAnimeUrl ? "https://kwik.si/" : "https://streameeeeee.site/");
                    proxyUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/proxy?url=${encodeURIComponent(m3u8Source.url)}&referer=${encodeURIComponent(referer)}`;
                }
            }
        }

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
                    <Link href="/" className="group flex items-center gap-2 text-white/70 hover:text-white transition-colors">
                        <div className="p-2 bg-white/5 rounded-full group-hover:bg-white/10 transition-colors">
                            <ArrowLeft className="w-5 h-5" />
                        </div>
                        <span className="font-medium hidden sm:block">Back to Home</span>
                    </Link>
                    <div className="w-[1px] h-6 bg-white/10 mx-2 hidden sm:block"></div>
                    <span className="font-semibold text-lg line-clamp-1">{media.title || media.name}</span>
                </div>

                {/* Main Content Grid */}
                <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 layout-container">
                    <div className={`grid grid-cols-1 ${isTvShow ? 'lg:grid-cols-12 items-start' : 'lg:grid-cols-12 max-w-5xl mx-auto items-start'} gap-8`}>

                        {/* Video & Info Section */}
                        <div className={`${isTvShow ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'} flex flex-col gap-6`}>
                            {/* Video Player */}
                            <div className="w-full bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-white/10">
                                {proxyUrl ? (
                                    <Player
                                        sourceUrl={proxyUrl}
                                        title={media.title || media.name || "Video Stream"}
                                        subtitles={sourceMap?.subtitles}
                                        mediaInfo={{
                                            id: mediaId,
                                            name: media.title || media.name,
                                            posterImage: media.posterImage || media.image,
                                            type: media.type,
                                            quality: media.quality,
                                            episodeId: episodeId
                                        }}
                                        className="relative w-full aspect-video"
                                    />
                                ) : (
                                    <div className="w-full aspect-video flex flex-col items-center justify-center bg-black/50 text-white/50 space-y-4">
                                        <Info className="w-12 h-12 text-red-400" />
                                        <span className="font-medium">Stream unavailable</span>
                                    </div>
                                )}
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
                                            {media.duration && (
                                                <div className="flex items-center gap-1.5">
                                                    <Clock className="w-4 h-4" />
                                                    <span>{media.duration}</span>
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
                                    {(media.genres || media.production) && (
                                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 text-sm">
                                            {media.genres && media.genres.length > 0 && (
                                                <div>
                                                    <span className="text-white/40 block mb-1 font-semibold uppercase tracking-wider text-xs">Genres</span>
                                                    <span className="text-white/90">{media.genres.join(", ")}</span>
                                                </div>
                                            )}
                                            {media.production && (
                                                <div>
                                                    <span className="text-white/40 block mb-1 font-semibold uppercase tracking-wider text-xs">Production</span>
                                                    <span className="text-white/90">{media.production}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Cast Row Section */}
                                    {media.casts && media.casts.length > 0 && (
                                        <div className="mt-8 pt-6 border-t border-white/5">
                                            <h3 className="text-xl font-bold text-white mb-4">Cast</h3>
                                            <div className="flex overflow-x-auto gap-4 hide-scrollbar pb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
                                                {media.casts.map((cast: any, idx: number) => {
                                                    const isObj = typeof cast === 'object';
                                                    const name = isObj ? cast.name : cast;
                                                    const character = isObj ? cast.character : undefined;
                                                    const image = isObj ? cast.image : null;

                                                    return (
                                                        <div key={idx} className="flex-shrink-0 w-[100px] group">
                                                            <div className="w-[100px] h-[100px] sm:w-[120px] sm:h-[120px] rounded-full overflow-hidden mb-3 border-[3px] border-transparent group-hover:border-[#7DA5FF]/60 transition-colors bg-white/5 shadow-xl">
                                                                {image ? (
                                                                    <img src={image} alt={name} className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-white/20 text-3xl font-bold bg-[#181818]">
                                                                        {name.charAt(0)}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="text-center w-full">
                                                                <p className="text-white/90 font-bold text-sm leading-tight line-clamp-2">{name}</p>
                                                                {character && <p className="text-[#7DA5FF] text-[11px] mt-1 font-semibold line-clamp-1">{character}</p>}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Episodes Sidebar (Only for TV Shows) */}
                        {isTvShow && defaultEpisodesList && (
                            <div className="lg:col-span-4 xl:col-span-3 h-full">
                                <EpisodeSelector
                                    episodes={defaultEpisodesList}
                                    currentEpisodeId={episodeId}
                                    mediaId={mediaId}
                                />
                            </div>
                        )}

                    </div>
                </div>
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
                <p className="text-white/50 max-w-md text-center mt-4">Ensure the Kenjitsu API is running or try refreshing the page.</p>
                <Link href="/" className="mt-8 px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-colors">
                    Return to Home
                </Link>
            </div>
        );
    }
}
