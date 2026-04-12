"use client";

import { useEffect, useState } from "react";
import { getHistory, WatchHistoryItem } from "@/utils/localStorage";
import MediaRow from "./MediaRow";

export default function RecentRow() {
    const [history, setHistory] = useState<WatchHistoryItem[]>([]);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        // Load history on mount
        setHistory(getHistory());

        // Optional: listen to storage events to update real-time if multiple tabs are open
        const handleStorageChange = () => {
            setHistory(getHistory());
        };
        window.addEventListener('storage', handleStorageChange);

        // Custom event for same-tab updates
        const handleLocalUpdate = () => {
            setHistory(getHistory());
        };
        window.addEventListener('kemi_history_update', handleLocalUpdate);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('kemi_history_update', handleLocalUpdate);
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
        <MediaRow title="Recently Watched" items={items} />
    );
}
