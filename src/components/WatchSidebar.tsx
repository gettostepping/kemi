"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import EpisodeSelector from "@/components/EpisodeSelector";
import { resolveEpisodeId, type WatchEpisode } from "@/lib/resolveEpisode";

export default function WatchSidebar({
    episodes,
    mediaId,
}: {
    episodes: WatchEpisode[];
    mediaId: string;
}) {
    const searchParams = useSearchParams();
    const epQuery = searchParams.get("ep");
    const episodeId = useMemo(
        () => resolveEpisodeId(epQuery, episodes),
        [epQuery, episodes],
    );

    return (
        <EpisodeSelector
            episodes={episodes}
            currentEpisodeId={episodeId ?? undefined}
            mediaId={mediaId}
        />
    );
}
