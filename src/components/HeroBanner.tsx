"use client";

import { useState } from "react";
import Link from "next/link";
import { Play, Info } from "lucide-react";
import MediaModal from "./MediaModal";
import { useRouter } from "next/navigation";
import { getMediaHistory } from "@/utils/localStorage";

interface HeroMovie {
    id: string;
    name: string;
    posterImage: string;
    type: string;
    releaseDate?: string;
    duration?: string;
    quality?: string;
    isAnime?: boolean;
}

export default function HeroBanner({ movie }: { movie: HeroMovie }) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const router = useRouter();

    if (!movie) return null;

    return (
        <div className="relative w-full h-[70vh] md:h-[85vh] mb-12">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={movie.posterImage}
                alt={movie.name}
                className="absolute inset-0 w-full h-full object-cover object-top opacity-60"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/40 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />

            <div className="absolute bottom-[10%] md:bottom-[20%] left-4 md:left-12 max-w-2xl z-20">
                {movie.type === "Movie" && (
                    <div className="flex items-center gap-2 mb-4 text-[#7DA5FF] font-black tracking-widest text-sm drop-shadow-md">
                        <span className="w-4 h-4 rounded-sm bg-[#7DA5FF] text-black flex items-center justify-center text-[10px]">N</span>
                        FILM
                    </div>
                )}
                <h1 className="text-5xl md:text-7xl font-black text-white mb-4 drop-shadow-lg leading-tight uppercase relative">
                    {movie.name}
                </h1>

                <div className="flex items-center gap-4 text-white text-sm font-semibold mb-6 drop-shadow-md">
                    {movie.releaseDate && <span>{movie.releaseDate}</span>}
                    <span className="border border-gray-400 px-1 rounded text-xs">TV-MA</span>
                    {movie.duration && <span>{movie.duration}</span>}
                    {movie.quality && <span className="border border-white/40 px-1 rounded bg-black/40">{movie.quality}</span>}
                </div>

                <p className="text-gray-200 text-lg md:text-xl mb-8 max-w-xl drop-shadow-md line-clamp-3">
                    Watch the latest blockbuster hit right now, ad-free and in stunning HD.
                </p>

                <div className="flex items-center gap-4">
                    <button onClick={() => {
                        const history = getMediaHistory(movie.id);
                        const watchPath = movie.isAnime ? '/anime/watch' : '/watch';
                        if (history && history.episodeId) {
                            router.push(`${watchPath}/${movie.id}?ep=${history.episodeId}`);
                        } else {
                            router.push(`${watchPath}/${movie.id}`);
                        }
                    }} className="bg-[#7DA5FF] text-black px-8 py-3 rounded md:text-lg font-bold flex items-center gap-2 hover:bg-[#5c8fff] transition-colors">
                        <Play className="w-6 h-6 fill-black" /> Play
                    </button>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="bg-gray-500/70 text-white px-8 py-3 rounded md:text-lg font-bold flex items-center gap-2 hover:bg-gray-500/90 transition-colors backdrop-blur-sm"
                    >
                        <Info className="w-6 h-6" /> More Info
                    </button>
                </div>
            </div>

            <MediaModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                mediaId={movie.id}
                initialData={{
                    name: movie.name,
                    posterImage: movie.posterImage,
                    type: movie.type,
                    releaseDate: movie.releaseDate,
                    duration: movie.duration,
                    quality: movie.quality
                }}
            />
        </div>
    );
}
