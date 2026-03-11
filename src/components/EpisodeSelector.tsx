"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { PlayCircle, ChevronDown, MonitorPlay } from "lucide-react";

interface Episode {
    id?: string;
    episodeId?: string;
    title?: string;
    number?: number;
    episodeNumber?: number;
    seasonNumber?: number;
}

export default function EpisodeSelector({
    episodes,
    currentEpisodeId,
    mediaId
}: {
    episodes: Episode[];
    currentEpisodeId?: string;
    mediaId: string;
}) {
    // Group episodes by season
    const seasons = useMemo(() => {
        const grouped: { [key: number]: Episode[] } = {};
        episodes.forEach(ep => {
            const sn = ep.seasonNumber || 1;
            if (!grouped[sn]) grouped[sn] = [];
            grouped[sn].push(ep);
        });
        return grouped;
    }, [episodes]);

    const seasonNumbers = Object.keys(seasons).map(Number).sort((a, b) => a - b);

    // Determine initial active season based on current episode
    const initialSeason = useMemo(() => {
        if (currentEpisodeId) {
            const currentEp = episodes.find(e => (e.episodeId || e.id) === currentEpisodeId);
            if (currentEp && currentEp.seasonNumber) return currentEp.seasonNumber;
        }
        return seasonNumbers.length > 0 ? seasonNumbers[0] : 1;
    }, [episodes, currentEpisodeId, seasonNumbers]);

    const [activeSeason, setActiveSeason] = useState<number>(initialSeason);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    useEffect(() => {
        setActiveSeason(initialSeason);
    }, [initialSeason]);

    // For outside click detection on dropdown
    const dropdownRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const activeEpisodes = seasons[activeSeason] || [];

    if (seasonNumbers.length === 0) return null;

    return (
        <div className="flex flex-col w-full bg-[#0a0a0a] rounded-2xl border border-white/10 overflow-hidden shadow-2xl h-[500px] lg:h-[calc(100vh-140px)] lg:max-h-[850px]">
            {/* Header Area */}
            <div className="px-5 py-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between relative z-30 shrink-0">
                <div className="flex flex-col">
                    <h2 className="text-[17px] font-bold text-white flex items-center gap-2 tracking-wide">
                        <MonitorPlay className="w-5 h-5 text-indigo-400" />
                        Episodes
                    </h2>
                    <span className="text-[11px] font-semibold text-white/50 uppercase tracking-widest mt-0.5">
                        {episodes.length} Total
                    </span>
                </div>

                {/* Season Dropdown */}
                <div className="relative" ref={dropdownRef}>
                    <button
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className="flex items-center gap-2 text-sm font-semibold bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 rounded-xl transition-all text-white/90 hover:text-white"
                    >
                        Season {activeSeason}
                        <ChevronDown className={`w-4 h-4 text-white/50 transition-transform duration-300 ${isDropdownOpen ? "rotate-180 text-white" : ""}`} />
                    </button>

                    {isDropdownOpen && (
                        <div className="absolute right-0 top-full mt-2 w-48 bg-[#151515]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="max-h-64 overflow-y-auto custom-scrollbar p-1.5">
                                {seasonNumbers.map(sn => (
                                    <button
                                        key={sn}
                                        onClick={() => {
                                            setActiveSeason(sn);
                                            setIsDropdownOpen(false);
                                        }}
                                        className={`w-full text-left px-4 py-2.5 text-sm rounded-xl transition-all duration-200 flex items-center justify-between ${activeSeason === sn ? "bg-indigo-500/10 text-indigo-400 font-bold" : "text-white/70 hover:text-white hover:bg-white/5"}`}
                                    >
                                        Season {sn}
                                        {activeSeason === sn && <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]"></div>}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Episode List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 flex flex-col gap-1.5">
                {activeEpisodes.map((ep, index) => {
                    const epId = ep.episodeId || ep.id;
                    const isActive = epId === currentEpisodeId;
                    const displayNum = ep.episodeNumber || ep.number || (index + 1);

                    return (
                        <Link
                            key={epId}
                            href={`/watch/${encodeURIComponent(mediaId)}?ep=${epId}`}
                            className={`
                                group relative flex items-center gap-4 p-3 rounded-xl transition-all duration-200 overflow-hidden shrink-0
                                ${isActive
                                    ? 'bg-indigo-500/10 border border-indigo-500/30'
                                    : 'hover:bg-white/[0.04] border border-transparent'
                                }
                            `}
                        >
                            {/* Number / Status Box */}
                            <div className={`shrink-0 w-12 h-10 flex items-center justify-center rounded-lg transition-colors duration-200 ${isActive ? 'bg-indigo-500/20 text-indigo-400' : 'bg-white/5 text-white/40 group-hover:text-white/80 group-hover:bg-white/10'}`}>
                                {isActive ? (
                                    <PlayCircle className="w-5 h-5 drop-shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                                ) : (
                                    <span className="font-mono text-sm font-bold">{displayNum}</span>
                                )}
                            </div>

                            {/* Details */}
                            <div className="flex-1 min-w-0 pr-2">
                                <h4 className={`text-[14px] font-bold truncate transition-colors duration-200 ${isActive ? 'text-white' : 'text-white/80 group-hover:text-white'}`}>
                                    {ep.title || `Episode ${displayNum}`}
                                </h4>
                                {isActive && (
                                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5 mt-0.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                                        Playing
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
