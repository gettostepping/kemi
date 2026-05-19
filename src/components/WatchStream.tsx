"use client";

import { useEffect, useState } from "react";
import { Loader2, Info } from "lucide-react";
import Player from "@/components/Player";

interface Subtitle {
    url: string;
    lang: string;
}

export default function WatchStream({
    episodeId,
    isAnime,
    mediaTitle,
    title,
    mediaInfo,
    className,
}: {
    episodeId: string;
    isAnime: boolean;
    mediaTitle?: string;
    title: string;
    mediaInfo?: {
        id: string;
        name?: string;
        posterImage?: string;
        type?: string;
        quality?: string;
        episodeId?: string;
    };
    className?: string;
}) {
    const [proxyUrl, setProxyUrl] = useState("");
    const [embedUrl, setEmbedUrl] = useState("");
    const [subtitles, setSubtitles] = useState<Subtitle[] | undefined>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const controller = new AbortController();

        async function loadSources() {
            setLoading(true);
            setError(null);
            setProxyUrl("");
            setEmbedUrl("");

            const params = new URLSearchParams({
                episodeId,
                isAnime: String(isAnime),
            });
            if (mediaTitle) params.set("title", mediaTitle);

            try {
                const res = await fetch(`/api/sources?${params}`, {
                    signal: controller.signal,
                });
                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    throw new Error(body.error || `Sources unavailable (${res.status})`);
                }
                const data = await res.json();
                if (cancelled) return;

                if (data.embedUrl) {
                    setEmbedUrl(data.embedUrl);
                } else if (data.proxyUrl) {
                    setProxyUrl(data.proxyUrl);
                    setSubtitles(data.subtitles);
                } else {
                    throw new Error("No playable stream returned");
                }
            } catch (e) {
                if (cancelled || (e instanceof DOMException && e.name === "AbortError")) return;
                setError(e instanceof Error ? e.message : "Failed to load stream");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadSources();
        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [episodeId, isAnime, mediaTitle]);

    if (loading) {
        return (
            <div className={`${className ?? ""} flex aspect-video items-center justify-center bg-black/80`}>
                <Loader2 className="h-10 w-10 animate-spin text-indigo-400" />
            </div>
        );
    }

    if (error) {
        return (
            <div className={`${className ?? ""} flex aspect-video flex-col items-center justify-center gap-3 bg-black/50 text-white/60`}>
                <Info className="h-10 w-10 text-red-400" />
                <span className="text-sm font-medium">{error}</span>
            </div>
        );
    }

    if (embedUrl) {
        return (
            <iframe
                src={embedUrl}
                title={title}
                className={className ?? "relative w-full aspect-video bg-black"}
                allowFullScreen
                allow="autoplay; fullscreen; encrypted-media"
                referrerPolicy="origin"
            />
        );
    }

    if (proxyUrl) {
        return (
            <Player
                sourceUrl={proxyUrl}
                title={title}
                subtitles={subtitles}
                mediaInfo={mediaInfo}
                className={className ?? "relative w-full aspect-video"}
            />
        );
    }

    return (
        <div className={`${className ?? ""} flex aspect-video items-center justify-center bg-black/50 text-white/50`}>
            Stream unavailable
        </div>
    );
}
