import { NextResponse } from 'next/server';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const title = searchParams.get('title');
    const type = searchParams.get('type') || 'movie';
    const year = searchParams.get('year');

    if (!title) {
        return NextResponse.json({ error: 'Missing title parameter' }, { status: 400 });
    }

    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
        return NextResponse.json({ error: 'TMDB API key not configured' }, { status: 500 });
    }

    // Determine TMDB search endpoint based on type
    const isTvShow = type.toLowerCase() === 'tv series' || type.toLowerCase() === 'tv';
    const tmdbType = isTvShow ? 'tv' : 'movie';
    let yearQuery = '';

    if (year && !isNaN(Number(year))) {
        // Only use the first 4 digits in case a full date is passed
        const yearInt = year.substring(0, 4);
        yearQuery = `&${isTvShow ? 'first_air_date_year' : 'primary_release_year'}=${yearInt}`;
    }

    try {
        const searchUrl = `https://api.themoviedb.org/3/search/${tmdbType}?query=${encodeURIComponent(title)}${yearQuery}&api_key=${apiKey}&language=en-US`;
        const searchRes = await fetch(searchUrl);
        const searchData = await searchRes.json();

        if (!searchData.results || searchData.results.length === 0) {
            // Fallback search without year if it failed with year
            if (yearQuery) {
                const fallbackSearchUrl = `https://api.themoviedb.org/3/search/${tmdbType}?query=${encodeURIComponent(title)}&api_key=${apiKey}&language=en-US`;
                const fallbackRes = await fetch(fallbackSearchUrl);
                const fallbackData = await fallbackRes.json();
                if (!fallbackData.results || fallbackData.results.length === 0) {
                    return NextResponse.json({ error: 'Not found on TMDB' }, { status: 404 });
                }
                searchData.results = fallbackData.results;
            } else {
                return NextResponse.json({ error: 'Not found on TMDB' }, { status: 404 });
            }
        }

        const result = searchData.results[0];
        const tmdbId = result.id;

        // Fetch rich details including credits (cast/crew) and external IDs (for IMDb)
        const detailsUrl = `https://api.themoviedb.org/3/${tmdbType}/${tmdbId}?append_to_response=credits,external_ids&api_key=${apiKey}&language=en-US`;
        const detailsRes = await fetch(detailsUrl);
        const detailsData = await detailsRes.json();

        // If it's a TV show, optionally fetch complete episode data for seasons
        let tmdbEpisodes: any[] = [];
        if (isTvShow && detailsData.seasons) {
            // Fetch all seasons in parallel to get full episode lists
            const seasonPromises = detailsData.seasons
                .filter((s: any) => s.season_number > 0) // Skip specials (season 0) usually
                .map((s: any) =>
                    fetch(`https://api.themoviedb.org/3/tv/${tmdbId}/season/${s.season_number}?api_key=${apiKey}&language=en-US`)
                        .then(res => res.json())
                );

            const seasonsData = await Promise.all(seasonPromises);

            // Flatten all episodes into a single array
            seasonsData.forEach((seasonObj: any) => {
                if (seasonObj.episodes) {
                    seasonObj.episodes.forEach((ep: any) => {
                        tmdbEpisodes.push({
                            season: ep.season_number,
                            number: ep.episode_number,
                            title: ep.name,
                            description: ep.overview,
                            image: ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : undefined,
                            releaseDate: ep.air_date
                        });
                    });
                }
            });
        }

        // Format to match our FlixHQ data structure for seamless merging
        const formattedData = {
            id: detailsData.id,
            title: isTvShow ? detailsData.name : detailsData.title,
            synopsis: detailsData.overview,
            posterImage: detailsData.poster_path ? `https://image.tmdb.org/t/p/w500${detailsData.poster_path}` : undefined,
            cover: detailsData.backdrop_path ? `https://image.tmdb.org/t/p/original${detailsData.backdrop_path}` : undefined,
            image: detailsData.poster_path ? `https://image.tmdb.org/t/p/w780${detailsData.poster_path}` : undefined,
            rating: detailsData.vote_average ? detailsData.vote_average.toFixed(1) : undefined,
            releaseDate: isTvShow ? detailsData.first_air_date : detailsData.release_date,
            duration: isTvShow
                ? (detailsData.episode_run_time?.[0] ? `${detailsData.episode_run_time[0]}m` : undefined)
                : (detailsData.runtime ? `${detailsData.runtime}m` : undefined),
            genre: detailsData.genres?.map((g: any) => g.name) || [],
            casts: detailsData.credits?.cast?.slice(0, 15).map((c: any) => ({
                name: c.name,
                character: c.character,
                image: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : null
            })) || [],
            production: detailsData.production_companies?.[0]?.name,
            score: detailsData.vote_average ? Math.round((detailsData.vote_average / 10) * 100) : undefined,
            tmdbEpisodes: tmdbEpisodes.length > 0 ? tmdbEpisodes : undefined,
            imdbId: detailsData.external_ids?.imdb_id
        };

        return NextResponse.json({ data: formattedData });
    } catch (e: any) {
        console.error("TMDB API Error:", e.message);
        return NextResponse.json({ error: 'Failed to fetch TMDB data' }, { status: 500 });
    }
}
