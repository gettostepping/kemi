import MediaGrid from "@/components/MediaGrid";
import Link from "next/link";

async function getSearchResults(query: string) {
    try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/media/search?q=${encodeURIComponent(query)}`, {
            cache: 'no-store'
        });
        if (!res.ok) throw new Error("Failed to fetch search results");
        return res.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q: string }> }) {
    const resolvedParams = await searchParams;
    const q = resolvedParams.q || "";

    if (!q) {
        return (
            <main className="min-h-screen pt-32 px-4 md:px-12 bg-[#0a0a0a] text-white">
                <h1 className="text-3xl font-bold mb-4">Search</h1>
                <p className="text-gray-400">Please enter a search term above to discover movies and TV shows.</p>
            </main>
        );
    }

    const results = await getSearchResults(q);

    return (
        <main className="min-h-screen pt-32 px-4 md:px-12 bg-[#0a0a0a] text-white">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-800">
                <h1 className="text-3xl font-bold">
                    Search Results for <span className="text-[#7DA5FF]">&quot;{q}&quot;</span>
                </h1>
            </div>

            {!results || !results.data || results.data.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                    <p className="text-2xl font-bold mb-2">No results found for &quot;{q}&quot;</p>
                    <p className="text-gray-400">Try adjusting your search or explore our popular categories.</p>
                </div>
            ) : (
                <MediaGrid items={results.data} />
            )}
        </main>
    );
}
