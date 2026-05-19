"use client";

import { useEffect, useState } from "react";
import { Play, Plus, Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getMediaHistory, toggleMyList, isInMyList } from "@/utils/localStorage";
import LoadingSpinner from "./LoadingSpinner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";

interface MediaModalProps {
    isOpen: boolean;
    onClose: () => void;
    mediaId?: string;
    initialData?: {
        name: string;
        posterImage: string;
        type?: string;
        releaseDate?: string | number;
        duration?: string;
        quality?: string;
        isAnime?: boolean;
    };
}

export default function MediaModal({ isOpen, onClose, mediaId, initialData }: MediaModalProps) {
    const [details, setDetails] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedSeason, setSelectedSeason] = useState<number>(1);
    const [inList, setInList] = useState(false);
    const [isAnime, setIsAnime] = useState(initialData?.isAnime || false);
    const router = useRouter();

    useEffect(() => {
        if (mediaId && isOpen) {
            setInList(isInMyList(mediaId));
        }
        const handleUpdate = () => mediaId && setInList(isInMyList(mediaId));
        window.addEventListener('kemi_list_update', handleUpdate);
        return () => window.removeEventListener('kemi_list_update', handleUpdate);
    }, [mediaId, isOpen]);

    useEffect(() => {
        if (!isOpen) {
            setDetails(null);
            return;
        }

        // Lock body scroll when open
        document.body.style.overflow = "hidden";

        const fetchDetails = async () => {
            if (!mediaId) return;
            setIsLoading(true);
            try {
                const isFlixhqId =
                    mediaId.startsWith("watch-series-") ||
                    mediaId.startsWith("watch-movie-") ||
                    mediaId.startsWith("watch-tv-") ||
                    mediaId.startsWith("tv-watch-") ||
                    mediaId.startsWith("movie-watch-") ||
                    mediaId.startsWith("episode-");
                const isAnimeUrl =
                    !isFlixhqId &&
                    !mediaId.startsWith("movie/") &&
                    !mediaId.startsWith("tv/") &&
                    !mediaId.startsWith("movie-") &&
                    !mediaId.startsWith("tv-");

                if (isAnimeUrl) {
                    // Fetch Kaido (Zoro-based) Anime Info
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}`);
                    if (res.ok) {
                        const data = await res.json();
                        let mediaDetails: any = {
                            ...data.data,
                            title: data.data.name,
                            posterImage: data.data.posterImage,
                            description: data.data.synopsis,
                            type: data.data.type || "TV",
                            quality: "HD",
                            isAnime: true
                        };
                        setIsAnime(true);

                        // Fetch episodes for anime
                        try {
                            const epRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/kaido/anime/${mediaId}/episodes`);
                            if (epRes.ok) {
                                const epData = await epRes.json();
                                mediaDetails.episodes = (epData.data || []).map((ep: any) => ({
                                    ...ep,
                                    season: 1,
                                    seasonNumber: 1,
                                    title: ep.title || `Episode ${ep.episodeNumber}`,
                                    id: ep.episodeId
                                }));

                                mediaDetails.seasons = [{ season: 1, name: "Season 1" }];
                                setSelectedSeason(1);
                            }
                        } catch (e) {
                            console.warn("Kaido episodes fetch failed", e);
                        }

                        setDetails(mediaDetails);
                    }
                } else {
                    // FlixHQ Logic
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/media/${mediaId}`);
                    if (res.ok) {
                        const data = await res.json();
                        let mediaDetails = data.data || data;
                        setIsAnime(false);

                        // TMDB Fallback Merge
                        try {
                            const title = mediaDetails.title || mediaDetails.name;
                            const type = mediaDetails.type || 'Movie';
                            let yearQuery = '';
                            if (mediaDetails.releaseDate) {
                                const match = mediaDetails.releaseDate.match(/\d{4}/);
                                if (match) yearQuery = `&year=${match[0]}`;
                            }

                            const tmdbRes = await fetch(`/api/tmdb/metadata?title=${encodeURIComponent(title)}&type=${encodeURIComponent(type)}${yearQuery}`);
                            if (tmdbRes.ok) {
                                const tmdbData = await tmdbRes.json();
                                if (tmdbData.data) {
                                    mediaDetails = { ...mediaDetails, ...tmdbData.data, episodes: mediaDetails.episodes };
                                }
                            }
                        } catch (tmdbErr) {
                            console.warn("TMDB fetch failed for modal", tmdbErr);
                        }

                        let eps = data.providerEpisodes || data.episodes || mediaDetails.episodes || mediaDetails.providerEpisodes;

                        // Apply TMDB Episode Metadata Merge
                        if (eps && mediaDetails.tmdbEpisodes) {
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
                                        const tmdbEp = mediaDetails.tmdbEpisodes.find((te: any) => te.season === sNum && te.number === eNum);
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

                        mediaDetails.episodes = eps;

                        if (eps && eps.length > 0) {
                            const uniqueSeasons = Array.from(new Set(eps.map((ep: any) => ep.seasonNumber || ep.season || 1))).sort((a: any, b: any) => a - b);
                            mediaDetails.seasons = uniqueSeasons.map(s => ({ season: s, name: `Season ${s}` }));

                            setSelectedSeason(uniqueSeasons[0] as number);
                        }

                        setDetails(mediaDetails);
                    }
                }
            } catch (error) {
                console.error("Failed to fetch media details:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDetails();

        return () => {
            document.body.style.overflow = "auto";
        };
    }, [isOpen, mediaId]);

    const displayData = details || initialData;

    return (
        <AnimatePresence>
            {isOpen && displayData && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center sm:px-4 sm:py-10">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
                    />

                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="relative w-full max-w-[850px] bg-[#181818] rounded-3xl overflow-hidden shadow-2xl z-10 sm:max-h-[90vh] flex flex-col hide-scrollbar"
                        style={{ maxHeight: "calc(100vh - 40px)" }}
                    >
                        {isLoading ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-12 relative min-h-[400px] w-full h-full">
                                <LoadingSpinner fullScreen={false} message="Fetching Media Data..." />
                                <button
                                    onClick={onClose}
                                    className="absolute top-4 right-4 z-50 p-2 bg-[#181818]/60 hover:bg-[#181818] rounded-full text-white transition-colors border border-gray-600/50"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        ) : (
                            <>
                                {/* Hero / Cover */}
                                <div className="relative w-full h-[400px] shrink-0 bg-black">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={displayData.posterImage || displayData.image || "https://fakeimg.pl/1200x600/282828/eae0d0/?text=Loading"}
                                        alt={displayData.name || displayData.title}
                                        className="w-full h-full object-cover object-top opacity-70"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-[#181818]/60 to-transparent" />
                                    <div className="absolute inset-0 bg-gradient-to-r from-[#181818]/80 via-transparent to-transparent" />

                                    <button
                                        onClick={onClose}
                                        className="absolute top-4 right-4 z-50 p-2 bg-[#181818]/60 hover:bg-[#181818] rounded-full text-white transition-colors border border-gray-600/50"
                                    >
                                        <X className="w-6 h-6" />
                                    </button>

                                    <div className="absolute bottom-6 left-6 md:left-12 right-6">
                                        <h1 className="text-4xl md:text-5xl font-black text-white mb-6 drop-shadow-md capitalize leading-tight">
                                            {displayData.name || displayData.title}
                                        </h1>

                                        <div className="flex items-center gap-3">
                                            <button
                                                onClick={() => {
                                                    onClose();
                                                    const watchPath = isAnime ? '/anime/watch' : '/watch';
                                                    let playUrl = `${watchPath}/${mediaId}`;
                                                    if (mediaId) {
                                                        const history = getMediaHistory(mediaId);
                                                        if (history && history.episodeId) {
                                                            playUrl = `${watchPath}/${mediaId}?ep=${history.episodeId}`;
                                                        }
                                                    }
                                                    router.push(playUrl);
                                                }}
                                                className="bg-[#7DA5FF] text-black px-6 md:px-8 py-2 md:py-2.5 rounded-full text-base md:text-lg font-bold flex items-center gap-2 hover:bg-[#5c8fff] transition-colors disabled:opacity-50"
                                                disabled={isLoading}
                                            >
                                                <Play className="w-5 h-5 fill-black md:w-6 md:h-6" /> {isLoading ? "Loading..." : "Play"}
                                            </button>
                                            <button
                                                onClick={() => {
                                                    const itemToSave = {
                                                        id: mediaId || displayData.id,
                                                        name: displayData.name || displayData.title || "Unknown",
                                                        posterImage: displayData.posterImage || displayData.image || "",
                                                        type: displayData.type || "Movie",
                                                        quality: displayData.quality
                                                    };
                                                    toggleMyList(itemToSave);
                                                }}
                                                className="w-10 h-10 md:w-11 md:h-11 border-2 border-gray-400 rounded-full flex items-center justify-center text-white hover:border-[#7DA5FF] hover:text-[#7DA5FF] hover:bg-[#7DA5FF]/10 transition-all"
                                            >
                                                {inList ? <Check className="w-6 h-6 text-[#7DA5FF]" /> : <Plus className="w-6 h-6" />}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Scrollable Container for Details & Episodes */}
                                <div className="flex-1 overflow-y-auto hide-scrollbar">
                                    {/* Details Grid */}
                                    <div className="p-6 md:p-12 pt-4 grid grid-cols-1 md:grid-cols-3 gap-8">
                                        {/* Left Column (Stats & Synopsis) */}
                                        <div className="md:col-span-2 space-y-4">
                                            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                                                <span className="text-green-500 font-bold text-base">
                                                    {details?.score ? `${details.score * 10}% Match` : "98% Match"}
                                                </span>
                                                {displayData.releaseDate && <span className="text-gray-300">{displayData.releaseDate}</span>}
                                                <span className="border border-gray-500 px-1.5 rounded text-gray-300 text-xs tracking-wider">
                                                    TV-MA
                                                </span>
                                                {displayData.duration && <span className="text-gray-300">{displayData.duration}</span>}
                                                {displayData.quality && (
                                                    <span className="border border-[#7DA5FF] text-[#7DA5FF] px-1.5 rounded text-[10px] tracking-wider uppercase">
                                                        {displayData.quality}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-white md:text-lg leading-relaxed pt-2 opacity-90">
                                                {details ? details.synopsis : "Loading synopsis..."}
                                            </p>
                                        </div>

                                        {/* Right Column (Cast, Genres, etc) */}
                                        <div className="space-y-4 text-sm">
                                            {details && details.casts && details.casts.length > 0 && (
                                                <div className="flex flex-col">
                                                    <span className="text-gray-500 mb-1">Cast:</span>
                                                    <span className="text-gray-300 hover:text-white transition-colors line-clamp-3">
                                                        {details.casts.map((c: any) => typeof c === 'object' ? c.name : c).join(", ")}
                                                        {details.casts.length > 3 ? ", more" : ""}
                                                    </span>
                                                </div>
                                            )}
                                            {details && details.genre && details.genre.length > 0 && (
                                                <div className="flex flex-col">
                                                    <span className="text-gray-500 mb-1">Genres:</span>
                                                    <span className="text-gray-300 line-clamp-2">{details.genre.join(", ")}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Episodes Section (If TV Show) */}
                                    {details && details.type !== 'Movie' && details.episodes && details.episodes.length > 0 && (
                                        <div className="px-6 md:px-12 pb-12 pt-0 mt-4">
                                            <div className="flex items-center justify-between mb-4 border-t border-gray-800 pt-6">
                                                <h3 className="text-xl font-bold text-white">Episodes</h3>
                                                {details.seasons && details.seasons.length > 0 && (
                                                    <select
                                                        value={selectedSeason}
                                                        onChange={(e) => setSelectedSeason(Number(e.target.value))}
                                                        className="bg-[#242424] text-white border border-gray-600 rounded px-3 py-1 outline-none focus:border-[#7DA5FF] font-semibold text-sm"
                                                    >
                                                        {details.seasons.map((season: any) => (
                                                            <option key={season.name || season.id || season.season} value={season.season || 1}>
                                                                {season.name || `Season ${season.season || 1}`}
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                                                {details.episodes
                                                    .filter((ep: any) => (ep.seasonNumber || ep.season || 1) === selectedSeason)
                                                    .map((ep: any, index: number) => {
                                                        const epId = ep.episodeId || ep.id;
                                                        return (
                                                            <div
                                                                key={epId}
                                                                className="flex items-center gap-3 p-3 rounded-lg bg-[#1f1f1f] hover:bg-white/5 border border-transparent transition-colors group"
                                                            >
                                                                <div className="text-lg text-gray-500 font-bold w-6 text-center shrink-0">
                                                                    {ep.episodeNumber || ep.number || index + 1}
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <h4 className="text-sm font-bold truncate mb-1 text-gray-200 group-hover:text-white transition-colors">
                                                                        {ep.title || `Episode ${ep.episodeNumber || ep.number || index + 1}`}
                                                                    </h4>
                                                                    <p className="text-xs text-gray-400 line-clamp-2">
                                                                        {ep.description || "A new episode in the season."}
                                                                    </p>
                                                                </div>
                                                                <button
                                                                    onClick={() => {
                                                                        onClose();
                                                                        const watchPath = isAnime ? '/anime/watch' : '/watch';
                                                                        router.push(`${watchPath}/${mediaId}?ep=${epId}`);
                                                                    }}
                                                                    className="w-10 h-10 shrink-0 border border-gray-500 rounded-full flex items-center justify-center text-white hover:border-[#7DA5FF] hover:text-black hover:bg-[#7DA5FF] transition-all opacity-0 group-hover:opacity-100"
                                                                >
                                                                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                                                                </button>
                                                            </div>
                                                        )
                                                    })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
