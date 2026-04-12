"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Play, Info, Plus, Check, ChevronLeft, ChevronRight } from "lucide-react";
import MediaModal from "./MediaModal";
import { toggleMyList, isInMyList, getMyList, getMediaHistory } from "@/utils/localStorage";
import { useRouter } from "next/navigation";

export interface MediaItem {
    id: string;
    name: string;
    title?: string;
    posterImage: string;
    image?: string;
    quality?: string;
    type?: string;
    releaseDate?: string | number;
    duration?: string;
    seasons?: number | null;
    totalEpisodes?: number | null;
    isAnime?: boolean;
}

export default function MediaRow({ title, items }: { title: string; items: MediaItem[] }) {
    const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
    const [selectedMediaData, setSelectedMediaData] = useState<any>(null);
    const [myListIds, setMyListIds] = useState<Set<string>>(new Set());
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);
    const router = useRouter();
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const scrollLeft = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollBy({ left: -450, behavior: 'smooth' });
        }
    };

    const scrollRight = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollBy({ left: 450, behavior: 'smooth' });
        }
    };

    const checkScroll = () => {
        if (scrollContainerRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
            setCanScrollLeft(scrollLeft > 0);
            setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
        }
    };

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (container) {
            checkScroll();
            container.addEventListener('scroll', checkScroll);
            window.addEventListener('resize', checkScroll);
            return () => {
                container.removeEventListener('scroll', checkScroll);
                window.removeEventListener('resize', checkScroll);
            };
        }
    }, [items]);

    useEffect(() => {
        setMyListIds(new Set(getMyList().map(i => i.id)));
        const handleUpdate = () => setMyListIds(new Set(getMyList().map(i => i.id)));
        window.addEventListener('kemi_list_update', handleUpdate);
        return () => window.removeEventListener('kemi_list_update', handleUpdate);
    }, []);

    if (!items || items.length === 0) return null;

    return (
        <div className="px-4 md:px-12 relative group/row">
            <h2 className="text-xl md:text-2xl font-bold mb-4 text-white hover:text-gray-300 transition-colors cursor-pointer">
                {title}
            </h2>
            <div className="relative">
                {/* Left Arrow */}
                {canScrollLeft && (
                    <button
                        onClick={scrollLeft}
                        className="absolute left-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-black/80 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-[#7DA5FF] hover:text-black transition-all opacity-0 group-hover/row:opacity-100 -ml-4 md:-ml-6 shadow-lg"
                    >
                        <ChevronLeft className="w-6 h-6" />
                    </button>
                )}

                {/* Right Arrow */}
                {canScrollRight && (
                    <button
                        onClick={scrollRight}
                        className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-black/80 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-[#7DA5FF] hover:text-black transition-all opacity-0 group-hover/row:opacity-100 -mr-4 md:-ml-6 shadow-lg"
                    >
                        <ChevronRight className="w-6 h-6" />
                    </button>
                )}

                <div ref={scrollContainerRef} className="flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x relative z-10">
                    {items.map((item) => (
                    <div
                        key={item.id}
                        onClick={() => {
                            setSelectedMediaId(item.id);
                            setSelectedMediaData(item);
                        }}
                        className="flex-none w-[180px] md:w-[220px] aspect-[2/3] relative rounded-md overflow-hidden bg-gray-900 group transition-all duration-300 hover:scale-[1.05] hover:z-20 shadow-lg snap-start cursor-pointer origin-center"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={item.posterImage || item.image || "https://fakeimg.pl/400x600/282828/eae0d0/?text=No+Cover"}
                            alt={item.name || item.title}
                            className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-60"
                            loading="lazy"
                        />

                        {/* Hover details */}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4 flex flex-col justify-end transform translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                            <h3 className="font-bold text-white mb-2 leading-tight line-clamp-2">{item.name || item.title}</h3>
                            <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-gray-300">
                                {item.releaseDate && <span>{item.releaseDate}</span>}
                                {item.quality && <span className="border border-[#7DA5FF] text-[#7DA5FF] px-1 text-[10px] rounded">{item.quality}</span>}
                                {item.duration && <span>{item.duration}</span>}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const history = getMediaHistory(item.id);
                                        const watchPath = item.isAnime ? '/anime/watch' : '/watch';
                                        if (history && history.episodeId) {
                                            router.push(`${watchPath}/${encodeURIComponent(item.id)}?ep=${history.episodeId}`);
                                        } else {
                                            router.push(`${watchPath}/${encodeURIComponent(item.id)}`);
                                        }
                                    }}
                                    className="flex-shrink-0 w-8 h-8 bg-[#7DA5FF] text-black rounded-full font-bold flex items-center justify-center hover:bg-[#5c8fff] transition-colors"
                                >
                                    <Play className="w-4 h-4 ml-1 fill-black" />
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        toggleMyList({
                                            id: item.id,
                                            name: item.name || item.title || 'Unknown',
                                            posterImage: item.posterImage || item.image || '',
                                            type: item.type || 'Movie',
                                            quality: item.quality
                                        });
                                    }}
                                    className="w-8 h-8 border border-gray-400 rounded-full flex items-center justify-center text-gray-300 hover:border-[#7DA5FF] hover:text-[#7DA5FF] transition-all"
                                >
                                    {myListIds.has(item.id) ? <Check className="w-4 h-4 text-[#7DA5FF]" /> : <Plus className="w-4 h-4" />}
                                </button>
                                <div className="ml-auto w-8 h-8 border border-gray-400 rounded-full flex items-center justify-center text-gray-300 hover:border-[#7DA5FF] hover:text-[#7DA5FF] transition-all">
                                    <Info className="w-4 h-4" />
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
                </div>
            </div>

            <MediaModal
                isOpen={!!selectedMediaId}
                onClose={() => setSelectedMediaId(null)}
                mediaId={selectedMediaId || undefined}
                initialData={selectedMediaData}
            />
        </div>
    );
}
