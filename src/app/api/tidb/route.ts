import { NextResponse } from 'next/server';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const imdbId = searchParams.get('imdb_id');
    const season = searchParams.get('season');
    const episode = searchParams.get('episode');

    if (!imdbId || !season || !episode) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    try {
        const url = `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}`;
        console.log(`[TIDB Proxy] Fetching from: ${url}`);

        const response = await fetch(url, {
            cache: 'no-store',
        });

        if (!response.ok) {
            if (response.status === 404) {
                console.log(`[TIDB Proxy] No segments found for ${imdbId} S${season}E${episode}`);
                return NextResponse.json({ error: 'No segments found' }, { status: 404 });
            }
            console.warn(`[TIDB Proxy] API error: ${response.status}`);
            return NextResponse.json({ error: 'API error' }, { status: response.status });
        }

        const data = await response.json();
        console.log(`[TIDB Proxy] Found segments for ${imdbId} S${season}E${episode}`);
        return NextResponse.json(data);
    } catch (error) {
        console.error('[TIDB Proxy] Failed to fetch segments:', error);
        return NextResponse.json({ error: 'Failed to fetch segments' }, { status: 500 });
    }
}
