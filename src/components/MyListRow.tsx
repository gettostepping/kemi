"use client";

import { useEffect, useState } from "react";
import { getMyList, WatchHistoryItem } from "@/utils/localStorage";
import MediaRow from "./MediaRow";

export default function MyListRow() {
    const [history, setHistory] = useState<WatchHistoryItem[]>([]);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        // Load history on mount
        setHistory(getMyList());

        // Listen for standard kemi list updates
        const handleLocalUpdate = () => {
            setHistory(getMyList());
        };
        window.addEventListener('kemi_list_update', handleLocalUpdate);

        return () => {
            window.removeEventListener('kemi_list_update', handleLocalUpdate);
        };
    }, []);

    if (!isMounted || history.length === 0) return null;

    // Convert to MediaItem format expected by MediaRow
    const items = history.map(h => ({
        id: h.id,
        name: h.name,
        posterImage: h.posterImage,
        type: h.type,
        quality: h.quality,
        isAnime: h.isAnime,
    }));

    return (
        <MediaRow title="My List" items={items} />
    );
}
