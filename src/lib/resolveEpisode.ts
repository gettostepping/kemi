export type WatchEpisode = {
    episodeId?: string;
    id?: string;
    seasonNumber?: number;
    episodeNumber?: number;
};

export function resolveEpisodeId(
    epQuery: string | null,
    episodes: WatchEpisode[],
): string | null {
    if (!episodes.length) return epQuery;

    let episodeId = epQuery;

    if (episodeId) {
        const seasonEpMatch = episodeId.match(/^s(\d+)-e(\d+)$/i);
        if (seasonEpMatch) {
            const seasonNum = Number(seasonEpMatch[1]);
            const epNum = Number(seasonEpMatch[2]);
            const byCode = episodes.find(
                (ep) =>
                    Number(ep.seasonNumber) === seasonNum &&
                    Number(ep.episodeNumber) === epNum,
            );
            if (byCode) episodeId = byCode.episodeId || byCode.id || null;
        }
        const known = episodes.some(
            (ep) => ep.episodeId === episodeId || ep.id === episodeId,
        );
        if (!known) episodeId = episodes[0].episodeId || episodes[0].id || null;
    } else {
        episodeId = episodes[0].episodeId || episodes[0].id || null;
    }

    return episodeId ?? null;
}
