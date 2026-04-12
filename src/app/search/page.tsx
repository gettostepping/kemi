import MediaGrid from "@/components/MediaGrid";
import MediaRow from "@/components/MediaRow";
import Link from "next/link";

async function getSearchResults(query: string, type?: string) {
    try {
        let url = "";
        if (type === "anime") {
            // Search anime using Kaido
            url = `${process.env.NEXT_PUBLIC_API_URL}/api/kaido/search?q=${encodeURIComponent(query)}`;
        } else {
            // Search movies/TV using FlixHQ
            url = `${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/media/search?q=${encodeURIComponent(query)}`;
        }
        const res = await fetch(url, {
            cache: 'no-store'
        });
        if (!res.ok) throw new Error("Failed to fetch search results");
        return res.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q: string; type?: string }> }) {
    const resolvedParams = await searchParams;
    const q = resolvedParams.q || "";
    const type = resolvedParams.type || "movies"; // Default to movies/tv

    if (!q) {
        return (
            <main className="min-h-screen pt-32 px-4 md:px-12 bg-[#0a0a0a] text-white">
                <h1 className="text-3xl font-bold mb-4">Search</h1>
                <p className="text-gray-400">Please enter a search term above to discover {type === "anime" ? "anime" : "movies and TV shows"}.</p>
            </main>
        );
    }

    const results = await getSearchResults(q, type);

    // Map results to MediaItem format
    let items: any[] = [];
    if (results?.data) {
        if (type === "anime") {
            items = results.data.map((item: any) => ({
                id: item.id,
                name: item.name || item.romaji || 'Unknown',
                posterImage: item.posterImage || item.image || "https://fakeimg.pl/400x600/282828/eae0d0/?text=No+Cover",
                type: item.type || "TV",
                quality: "HD",
                isAnime: true,
            }));
        } else {
            items = results.data.map((item: any) => ({
                id: item.id,
                name: item.name || item.title,
                posterImage: item.posterImage || item.image,
                type: item.type,
                quality: item.quality,
                isAnime: false,
            }));
        }
    }

    const sectionTitle = type === "anime" ? "Anime" : "Movies & TV";

    return (
        <main className="min-h-screen pt-32 px-4 md:px-12 bg-[#0a0a0a] text-white">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-800">
                <h1 className="text-3xl font-bold">
                    Search Results for <span className="text-[#7DA5FF]">&quot;{q}&quot;</span>
                    <span className="text-gray-400 text-lg ml-4">in {sectionTitle}</span>
                </h1>
            </div>

            {!results || !results.data || results.data.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                    <p className="text-2xl font-bold mb-2">No results found for &quot;{q}&quot;</p>
                    <p className="text-gray-400">Try adjusting your search or explore our popular categories.</p>
                </div>
            ) : (
                <MediaRow title={`${sectionTitle} Results`} items={items} />
            )}
        </main>
    );
}
