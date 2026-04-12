"use client";

import { useState, useEffect, useRef } from "react";
import Player from "./Player";
import { Info } from "lucide-react";

interface ClientPlayerProps {
    episodeId: string;
    version?: "sub" | "dub";
    mediaTitle: string;
    epNumber: number;
    title: string;
    mediaInfo?: {
        id: string;
        name?: string;
        posterImage?: string;
        type?: string;
        quality?: string;
        episodeId?: string;
        isAnime?: boolean;
        imdbId?: string;
        season?: number;
        episode?: number;
    };
    episodes?: Array<{ id: string; number: number; title?: string }>;
    className?: string;
}

export default function ClientPlayer({
    episodeId,
    version = "sub",
    mediaTitle,
    epNumber,
    title,
    mediaInfo,
    episodes,
    className,
}: ClientPlayerProps) {
    const [sourceUrl, setSourceUrl] = useState<string | null>(null);
    const [subtitles, setSubtitles] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (!episodeId) return;

        // Cancel any in-flight request from a previous episode
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);
        setError(null);
        setSourceUrl(null);
        setSubtitles([]);

        const params = new URLSearchParams({ episodeId, version });
        if (mediaTitle) params.set("title", mediaTitle);
        if (epNumber != null) params.set("epNumber", String(epNumber));
        if (mediaInfo?.isAnime) params.set("isAnime", "true");

        fetch(`/api/sources?${params.toString()}`, { signal: controller.signal })
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok || !data.proxyUrl) {
                    throw new Error(data.error || "No stream found");
                }
                setSourceUrl(data.proxyUrl);
                setSubtitles(data.subtitles ?? []);
            })
            .catch((err) => {
                if (err.name === "AbortError") return;
                console.error("[ClientPlayer] Source fetch failed:", err);
                setError(err.message ?? "Stream unavailable");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [episodeId, version, mediaTitle, epNumber]);

    if (loading) {
        return (
            <div className={`${className ?? ""} w-full aspect-video flex flex-col items-center justify-center bg-black gap-4`}>
                <div className="w-10 h-10 rounded-full border-2 border-white/10 border-t-indigo-500 animate-spin" />
                <p className="text-white/40 text-sm font-medium">Loading stream…</p>
            </div>
        );
    }

    if (error || !sourceUrl) {
        return (
            <div className={`${className ?? ""} w-full aspect-video flex flex-col items-center justify-center bg-black/60 gap-3`}>
                <Info className="w-10 h-10 text-red-400/80" />
                <p className="text-white/50 text-sm font-medium">
                    {error ?? "Stream unavailable"}
                </p>
            </div>
        );
    }

    return (
        <Player
            sourceUrl={sourceUrl}
            title={title}
            subtitles={subtitles}
            mediaInfo={mediaInfo}
            episodes={episodes}
            className={className}
        />
    );
}
