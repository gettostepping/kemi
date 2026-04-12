import MediaRow from "@/components/MediaRow";
import { Play, Info } from "lucide-react";
import Link from "next/link";

async function getMoviesData() {
    try {
        const popularRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/movies/category/popular`, {
            next: { revalidate: 3600 }
        });
        const topRatedRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/movies/category/top-rated`, {
            next: { revalidate: 3600 }
        });

        const popular = popularRes.ok ? await popularRes.json() : null;
        const topRated = topRatedRes.ok ? await topRatedRes.json() : null;

        return {
            popular: (popular?.data || []).map((item: any) => ({ ...item, isAnime: false })),
            topRated: (topRated?.data || []).map((item: any) => ({ ...item, isAnime: false }))
        };
    } catch (error) {
        console.error(error);
        return null;
    }
}

export default async function MoviesPage() {
    const data = await getMoviesData();

    if (!data || (data.popular.length === 0 && data.topRated.length === 0)) {
        return (
            <main className="min-h-screen flex items-center justify-center text-white bg-[#0a0a0a]">
                <h1 className="text-2xl font-bold">Failed to load Movies.</h1>
            </main>
        );
    }

    const heroMovie = data.popular[0];

    return (
        <main className="min-h-screen bg-[#0a0a0a] pb-24">
            {/* Hero Banner */}
            {heroMovie && (
                <div className="relative w-full h-[70vh] md:h-[85vh] mb-12">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={heroMovie.posterImage || heroMovie.image}
                        alt={heroMovie.name || heroMovie.title}
                        className="absolute inset-0 w-full h-full object-cover object-top opacity-60"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/40 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />

                    <div className="absolute bottom-[10%] md:bottom-[20%] left-4 md:left-12 max-w-2xl z-20">
                        <h1 className="text-5xl md:text-7xl font-black text-white mb-4 drop-shadow-lg leading-tight uppercase relative">
                            {heroMovie.name || heroMovie.title}
                        </h1>

                        <div className="flex items-center gap-4 text-white text-sm font-semibold mb-6 drop-shadow-md">
                            {heroMovie.releaseDate && <span>{heroMovie.releaseDate}</span>}
                            <span className="border border-gray-400 px-1 rounded text-xs">TV-MA</span>
                            {heroMovie.duration && <span>{heroMovie.duration}</span>}
                        </div>

                        <p className="text-gray-200 text-lg md:text-xl mb-8 max-w-xl drop-shadow-md line-clamp-3">
                            Discover blockbusters and critically acclaimed films ready for your movie night.
                        </p>

                        <div className="flex items-center gap-4">
                            <Link href={`/watch/${heroMovie.id}`} className="bg-[#7DA5FF] text-black px-8 py-3 rounded md:text-lg font-bold flex items-center gap-2 hover:bg-[#5c8fff] transition-colors">
                                <Play className="w-6 h-6 fill-black" /> Play
                            </Link>
                            <button className="bg-gray-500/70 text-white px-8 py-3 rounded md:text-lg font-bold flex items-center gap-2 hover:bg-gray-500/90 transition-colors backdrop-blur-sm">
                                <Info className="w-6 h-6" /> More Info
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Media Rows */}
            <div className="space-y-4 md:space-y-8 relative z-30 -mt-16 md:-mt-32">
                {data.popular.length > 0 && <MediaRow title="Popular Movies" items={data.popular.slice(1)} />}
                {data.topRated.length > 0 && <MediaRow title="Top Rated Movies" items={data.topRated} />}
            </div>
        </main>
    );
}
