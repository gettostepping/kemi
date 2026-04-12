"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, ChevronDown, List, Loader2 } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCirclePlay } from "@fortawesome/free-solid-svg-icons";

interface Episode {
  id?: string;
  episodeId?: string;
  title?: string;
  number?: number;
  episodeNumber?: number;
  seasonNumber?: number;
  description?: string;
  image?: string;
}

export default function EpisodeSelector({
  episodes,
  currentEpisodeId,
  mediaId,
  basePath = "/watch",
}: {
  episodes: Episode[];
  currentEpisodeId?: string;
  mediaId: string;
  basePath?: string;
}) {
  const seasons = useMemo(() => {
    const grouped: { [key: number]: Episode[] } = {};
    episodes.forEach((ep) => {
      const sn = ep.seasonNumber || 1;
      if (!grouped[sn]) grouped[sn] = [];
      grouped[sn].push(ep);
    });
    return grouped;
  }, [episodes]);

  const seasonNumbers = Object.keys(seasons)
    .map(Number)
    .sort((a, b) => a - b);

  const initialSeason = useMemo(() => {
    if (currentEpisodeId) {
      const currentEp = episodes.find(
        (e) => (e.episodeId || e.id) === currentEpisodeId,
      );
      if (currentEp?.seasonNumber) return currentEp.seasonNumber;
    }
    return seasonNumbers.length > 0 ? seasonNumbers[0] : 1;
  }, [episodes, currentEpisodeId, seasonNumbers]);

  const [activeSeason, setActiveSeason] = useState<number>(initialSeason);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loadingEpisodeId, setLoadingEpisodeId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeEpRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const handleEpisodeClick = (epId: string) => {
    setLoadingEpisodeId(epId);
    router.push(`${basePath}/${encodeURIComponent(mediaId)}?ep=${epId}`);
  };

  useEffect(() => {
    setActiveSeason(initialSeason);
  }, [initialSeason]);

  // Clear loading state when the current episode changes
  useEffect(() => {
    if (loadingEpisodeId && currentEpisodeId && loadingEpisodeId === currentEpisodeId) {
      setLoadingEpisodeId(null);
    }
  }, [currentEpisodeId, loadingEpisodeId]);

  // Auto-scroll active episode into view
  useEffect(() => {
    const t = setTimeout(() => {
      activeEpRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 250);
    return () => clearTimeout(t);
  }, [activeSeason, currentEpisodeId]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const activeEpisodes = seasons[activeSeason] || [];
  const multiSeason = seasonNumbers.length > 1;

  if (seasonNumbers.length === 0) return null;

  return (
    <div className="flex flex-col w-full h-125 lg:h-[calc(100vh-140px)] lg:max-h-215 bg-[#0a0a0a] rounded-2xl border border-white/5 overflow-hidden shadow-2xl">
      {/* ── Header ── */}
      <div className="shrink-0 px-4 py-3.5 border-b border-white/5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <List className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-sm font-bold text-white truncate">
            Episodes
          </span>
          <span className="text-xs text-white/30 font-medium shrink-0">
            {activeEpisodes.length}
          </span>
        </div>

        {/* Season selector */}
        {multiSeason && (
          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-all duration-150"
            >
              Season {activeSeason}
              <ChevronDown
                className="w-3.5 h-3.5 text-white/40 transition-transform duration-200"
                style={{
                  transform: dropdownOpen ? "rotate(180deg)" : "rotate(0deg)",
                }}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-40 bg-[#111111] border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
                <div className="p-1 max-h-52 overflow-y-auto">
                  {seasonNumbers.map((sn) => (
                    <button
                      key={sn}
                      onClick={() => {
                        setActiveSeason(sn);
                        setDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center justify-between ${
                        activeSeason === sn
                          ? "bg-indigo-500/15 text-indigo-300"
                          : "text-white/60 hover:text-white hover:bg-white/5"
                      }`}
                    >
                      Season {sn}
                      {activeSeason === sn && (
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 block" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Episode list ── */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto py-2 px-2 flex flex-col gap-0.5"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor: "#1f2937 transparent",
        }}
      >
        {activeEpisodes.map((ep, index) => {
          const epId = ep.episodeId || ep.id;
          const isActive = epId === currentEpisodeId;
          const num = ep.episodeNumber ?? ep.number ?? index + 1;
          const hasThumb = !!ep.image;
          const isLoading = loadingEpisodeId === epId;

          return (
            <button
              key={epId ?? index}
              onClick={() => handleEpisodeClick(epId || '')}
              ref={isActive ? activeEpRef : null}
              disabled={isLoading}
              className={`group relative flex items-stretch rounded-xl overflow-hidden transition-all duration-150 shrink-0 text-left ${
                isActive
                  ? "bg-indigo-500/10 border border-indigo-500/25"
                  : "border border-transparent hover:bg-white/4 hover:border-white/6"
              }`}
              style={{ minHeight: hasThumb ? "72px" : "54px" }}
            >
              {/* Active left bar */}
              {isActive && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-indigo-500 shadow-[0_0_8px_2px_rgba(99,102,241,0.4)]" />
              )}

              {/* Thumbnail */}
              {hasThumb ? (
                <div
                  className="relative shrink-0 overflow-hidden"
                  style={{ width: "108px" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ep.image}
                    alt={ep.title ?? `Episode ${num}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                  {/* dim overlay */}
                  <div className="absolute inset-0 bg-black/30" />

                  {/* Active play badge */}
                  {isActive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      {isLoading ? (
                        <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center shadow-[0_0_16px_rgba(99,102,241,0.6)]">
                          <Loader2 className="w-3 h-3 text-white animate-spin" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center shadow-[0_0_16px_rgba(99,102,241,0.6)]">
                          <Play
                            className="w-3 h-3 fill-white text-white"
                            style={{ marginLeft: "1px" }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Hover play badge */}
                  {!isActive && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                      {isLoading ? (
                        <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                          <Loader2 className="w-2.5 h-2.5 text-white animate-spin" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                          <Play
                            className="w-2.5 h-2.5 fill-white text-white"
                            style={{ marginLeft: "1px" }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Number column */
                <div
                  className={`shrink-0 w-12 flex items-center justify-center border-r ${
                    isActive ? "border-indigo-500/20" : "border-white/4"
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                  ) : isActive ? (
                    <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.5)]">
                      <Play
                        className="w-2.5 h-2.5 fill-white text-white"
                        style={{ marginLeft: "1px" }}
                      />
                    </div>
                  ) : (
                    <span className="text-[12px] font-bold font-mono text-white/25 group-hover:text-white/50 transition-colors duration-150">
                      {num}
                    </span>
                  )}
                </div>
              )}

              {/* Text */}
              <div className="flex-1 min-w-0 flex flex-col justify-center px-3 py-2.5 gap-0.5">
                {hasThumb && (
                  <p
                    className={`text-[10px] font-bold uppercase tracking-widest leading-none mb-1 ${
                      isActive ? "text-indigo-400" : "text-white/25"
                    }`}
                  >
                    {isActive ? (
                      <span className="flex items-center gap-1">
                        <FontAwesomeIcon
                          icon={faCirclePlay}
                          className="w-2.5 h-2.5"
                        />
                        Now Playing
                      </span>
                    ) : (
                      `EP ${num}`
                    )}
                  </p>
                )}
                <h4
                  className={`text-[13px] font-semibold leading-snug truncate transition-colors duration-150 ${
                    isActive
                      ? "text-white"
                      : "text-white/70 group-hover:text-white/90"
                  }`}
                >
                  {ep.title ?? `Episode ${num}`}
                </h4>
                {ep.description && (
                  <p
                    className="text-[11px] text-white/30 leading-snug mt-0.5"
                    style={{
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {ep.description}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Footer ── */}
      <div className="shrink-0 px-4 py-2.5 border-t border-white/5 flex items-center justify-between">
        <span className="text-[11px] text-white/20 font-medium">
          {multiSeason ? `Season ${activeSeason}` : "Episodes"} &middot;{" "}
          {activeEpisodes.length} total
        </span>
        {currentEpisodeId && (
          <span className="flex items-center gap-1.5 text-[11px] text-indigo-400/70 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
            Playing
          </span>
        )}
      </div>
    </div>
  );
}
