export interface WatchHistoryItem {
    id: string; // Media ID
    name: string;
    posterImage: string;
    type: string;
    quality?: string;
    episodeId?: string; // If TV show
    timestamp: number;
    duration: number;
    updatedAt: number;
    isAnime?: boolean;
}

const HISTORY_KEY = 'kemi_watch_history';
const MAX_HISTORY_ITEMS = 50; // Keep the latest 50 items

export const getHistory = (): WatchHistoryItem[] => {
    if (typeof window === 'undefined') return [];
    try {
        const data = localStorage.getItem(HISTORY_KEY);
        if (data) {
            return JSON.parse(data);
        }
    } catch (e) {
        console.error("Failed to parse history from local storage", e);
    }
    return [];
};

export const getMediaHistory = (mediaId: string): WatchHistoryItem | undefined => {
    const history = getHistory();
    return history.find(item => item.id === mediaId);
};

export const saveToHistory = (item: WatchHistoryItem) => {
    if (typeof window === 'undefined') return;

    try {
        const history = getHistory();
        const existingIndex = history.findIndex(h => h.id === item.id);

        let newHistory = [...history];

        if (existingIndex >= 0) {
            // Check if episode changed
            const isNewEpisode = newHistory[existingIndex].episodeId !== item.episodeId;
            
            // Update existing entry
            if (isNewEpisode) {
                newHistory[existingIndex] = { ...item, updatedAt: Date.now() };
            } else {
                newHistory[existingIndex] = { ...newHistory[existingIndex], ...item, updatedAt: Date.now() };
            }
        } else {
            // Add new entry
            newHistory.push({ ...item, updatedAt: Date.now() });
        }

        // Sort by most recently updated
        newHistory.sort((a, b) => b.updatedAt - a.updatedAt);

        // Cap array size
        if (newHistory.length > MAX_HISTORY_ITEMS) {
            newHistory = newHistory.slice(0, MAX_HISTORY_ITEMS);
        }

        localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
    } catch (e) {
        console.error("Failed to save history to local storage", e);
    }
};

export const removeFromHistory = (mediaId: string) => {
    if (typeof window === 'undefined') return;

    try {
        const history = getHistory();
        const newHistory = history.filter(h => h.id !== mediaId);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
    } catch (e) {
        console.error("Failed to remove history from local storage", e);
    }
};

// --- MY LIST FEATURES ---
const MY_LIST_KEY = 'kemi_my_list';

export const getMyList = (): WatchHistoryItem[] => {
    if (typeof window === 'undefined') return [];
    try {
        const data = localStorage.getItem(MY_LIST_KEY);
        if (data) {
            return JSON.parse(data);
        }
    } catch (e) {
        console.error("Failed to parse my list from local storage", e);
    }
    return [];
};

export const isInMyList = (mediaId: string): boolean => {
    const list = getMyList();
    return list.some(item => item.id === mediaId);
};

export const toggleMyList = (item: Omit<WatchHistoryItem, 'timestamp' | 'duration' | 'updatedAt'>) => {
    if (typeof window === 'undefined') return false;

    try {
        const list = getMyList();
        const existingIndex = list.findIndex(h => h.id === item.id);

        // If it exists, remove it
        if (existingIndex >= 0) {
            const newList = list.filter(h => h.id !== item.id);
            localStorage.setItem(MY_LIST_KEY, JSON.stringify(newList));
            window.dispatchEvent(new Event('kemi_list_update'));
            return false; // Returns false meaning it is no longer in the list
        }

        // Otherwise, add it
        const newList = [{ ...item, timestamp: Date.now(), duration: 0, updatedAt: Date.now() }, ...list];
        localStorage.setItem(MY_LIST_KEY, JSON.stringify(newList));
        window.dispatchEvent(new Event('kemi_list_update'));
        return true; // Returns true meaning it is now in the list
    } catch (e) {
        console.error("Failed to toggle my list in local storage", e);
        return false;
    }
};

