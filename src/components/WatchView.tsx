"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import WatchStream from "@/components/WatchStream";
import { resolveEpisodeId, type WatchEpisode } from "@/lib/resolveEpisode";

export default function WatchView({
    mediaId,
    media,
    episodes,
    isAnime,
}: {
    mediaId: string;
    media: {
        title?: string;
        name?: string;
        type?: string;
        posterImage?: string;
        image?: string;
        quality?: string;
    };
    episodes: WatchEpisode[];
    isAnime: boolean;
}) {
    const searchParams = useSearchParams();
    const epQuery = searchParams.get("ep");

    const episodeId = useMemo(
        () => resolveEpisodeId(epQuery, episodes),
        [epQuery, episodes],
    );

    const title = media.title || media.name || "Video Stream";

    if (!episodeId) {
        return (
            <div className="flex aspect-video flex-col items-center justify-center bg-black/50 text-white/50">
                No streams available for this title.
            </div>
        );
    }

    return (
        <WatchStream
            key={episodeId}
            episodeId={episodeId}
            isAnime={isAnime}
            mediaTitle={title}
            title={title}
            mediaInfo={{
                id: mediaId,
                name: title,
                posterImage: media.posterImage || media.image,
                type: media.type,
                quality: media.quality,
                episodeId,
            }}
            className="relative aspect-video w-full"
        />
    );
}
