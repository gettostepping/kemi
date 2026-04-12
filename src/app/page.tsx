import MediaRow, { MediaItem } from "@/components/MediaRow";
import RecentRow from "@/components/RecentRow";
import MyListRow from "@/components/MyListRow";
import HeroBanner from "@/components/HeroBanner";
import Link from "next/link";

async function getHomeData() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flixhq/home`, {
      next: { revalidate: 3600 } // Cache for 1 hour
    });
    if (!res.ok) throw new Error("Failed to fetch home data");
    return res.json();
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function Home() {
  const data = await getHomeData();

  if (!data) {
    return (
      <main className="min-h-screen flex items-center justify-center text-white">
        <h1 className="text-2xl font-bold">Failed to load content. Ensure the Kenjitsu API is running.</h1>
      </main>
    );
  }

  // Extract a hero movie from the trending list
  const heroMovie = data.trending?.Movies?.[0] || data.recentReleases?.Movies?.[0];

  // Helper to add isAnime=false to all items
  const addIsAnimeFlag = (items: any[]) => items.map((item: any) => ({ ...item, isAnime: false }));

  return (
    <main className="min-h-screen bg-[#0a0a0a] pb-24">
      {/* Hero Banner */}
      {heroMovie && <HeroBanner movie={{ ...heroMovie as any, isAnime: false }} />}

      {/* Media Rows */}
      <div className="flex flex-col gap-8 md:gap-12 relative z-30 -mt-16 md:-mt-32 pb-12">
        <RecentRow />
        <MyListRow />
        {data.trending?.Movies && <MediaRow title="Trending Movies" items={addIsAnimeFlag(data.trending.Movies.slice(1))} />}
        {data.trending?.Tv && <MediaRow title="Trending TV Shows" items={addIsAnimeFlag(data.trending.Tv)} />}
        {data.recentReleases?.Movies && <MediaRow title="New Releases" items={addIsAnimeFlag(data.recentReleases.Movies)} />}
        {data.upcoming && <MediaRow title="Coming Soon" items={addIsAnimeFlag(data.upcoming)} />}
      </div>
    </main>
  );
}
