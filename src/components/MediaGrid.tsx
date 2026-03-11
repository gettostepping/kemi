"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Info, Plus, Check } from "lucide-react";
import MediaModal from "./MediaModal";
import { MediaItem } from "./MediaRow";
import { toggleMyList, getMyList } from "@/utils/localStorage";

export default function MediaGrid({ items }: { items: MediaItem[] }) {
    const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
    const [selectedMediaData, setSelectedMediaData] = useState<any>(null);
    const [myListIds, setMyListIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        setMyListIds(new Set(getMyList().map(i => i.id)));
        const handleUpdate = () => setMyListIds(new Set(getMyList().map(i => i.id)));
        window.addEventListener('kemi_list_update', handleUpdate);
        return () => window.removeEventListener('kemi_list_update', handleUpdate);
    }, []);

    if (!items || items.length === 0) return null;

    return (
        <div className="relative">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 xl:gap-6 pb-20 pt-4 relative z-10">
                {items.map((item) => (
                    <div
                        key={item.id}
                        onClick={() => {
                            setSelectedMediaId(item.id);
                            setSelectedMediaData(item);
                        }}
                        className="w-full aspect-[2/3] relative rounded-md overflow-hidden bg-gray-900 group transition-all duration-300 hover:scale-[1.05] hover:z-20 shadow-lg cursor-pointer origin-center"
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
                                <Link
                                    href={`/watch/${encodeURIComponent(item.id)}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex-shrink-0 w-8 h-8 bg-[#7DA5FF] text-black rounded-full font-bold flex items-center justify-center hover:bg-[#5c8fff] transition-colors"
                                >
                                    <Play className="w-4 h-4 ml-1 fill-black" />
                                </Link>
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

            <MediaModal
                isOpen={!!selectedMediaId}
                onClose={() => setSelectedMediaId(null)}
                mediaId={selectedMediaId || undefined}
                initialData={selectedMediaData}
            />
        </div>
    );
}
