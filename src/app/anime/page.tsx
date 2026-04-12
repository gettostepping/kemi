import MediaRow from "@/components/MediaRow";
import HeroBanner from "@/components/HeroBanner";

async function getKaidoHome() {
    try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/kaido/home`, {
            next: { revalidate: 3600 }
        });
        if (!res.ok) return null;
        return res.json();
    } catch {
        return null;
    }
}

const mapToMedia = (item: any) => ({
    id: item.id || '',
    name: item.name || item.romaji || 'Unknown',
    posterImage: item.posterImage || item.image || "https://fakeimg.pl/400x600/282828/eae0d0/?text=No+Cover",
    type: item.type || "TV",
    quality: "HD",
    duration: item.episodes?.sub ? `${item.episodes.sub} Eps` : undefined,
    isAnime: true,
});

export default async function AnimePage() {
    const data = await getKaidoHome();

    if (!data) {
        return (
            <main className="min-h-screen flex items-center justify-center text-white">
                <h1 className="text-2xl font-bold">Failed to load Anime content. Ensure the Kenjitsu API is running.</h1>
            </main>
        );
    }

    const topAiring = (data.topAiring || []).map(mapToMedia);
    const popular = (data.mostPopular || []).map(mapToMedia);
    const trending = (data.trending || []).map(mapToMedia);
    const recentlyAdded = (data.recentlyAdded || []).map(mapToMedia);
    const recentlyUpdated = (data.recentlyUpdated || []).map(mapToMedia);

    const heroItem = trending[0] || topAiring[0] || null;

    return (
        <main className="min-h-screen bg-[#0a0a0a] pb-24">
            {heroItem && <HeroBanner movie={{ ...heroItem as any, isAnime: true }} />}

            <div className="flex flex-col gap-8 md:gap-12 relative z-30 -mt-16 md:-mt-32 pb-12">
                {topAiring.length > 0 && <MediaRow title="Top Airing" items={topAiring} />}
                {trending.length > 0 && <MediaRow title="Trending" items={trending} />}
                {popular.length > 0 && <MediaRow title="Most Popular" items={popular} />}
                {recentlyUpdated.length > 0 && <MediaRow title="Recently Updated" items={recentlyUpdated} />}
                {recentlyAdded.length > 0 && <MediaRow title="Recently Added" items={recentlyAdded} />}
            </div>
        </main>
    );
}
