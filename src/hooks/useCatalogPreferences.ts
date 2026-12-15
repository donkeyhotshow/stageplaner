import { useState, useCallback } from 'react';

const FAVORITES_STORAGE_KEY = 'stagecraft_favorites';
const RECENT_STORAGE_KEY = 'stagecraft_recent_items';
const DEFAULT_FAVORITES = ['sc-table', 'sc-chair', 'item-dais-platform'];
const MAX_RECENT_ITEMS = 12;

function readStringArray(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

export function useCatalogPreferences() {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readStringArray(FAVORITES_STORAGE_KEY, DEFAULT_FAVORITES)
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readStringArray(RECENT_STORAGE_KEY, DEFAULT_FAVORITES)
  );

  const toggleFavorite = useCallback((itemId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [itemId, ...prev];
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const recordRecentItem = useCallback((itemId: string) => {
    setRecentIds((prev) => {
      const next = [itemId, ...prev.filter((id) => id !== itemId)].slice(0, MAX_RECENT_ITEMS);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  return {
    favoriteIds,
    recentIds,
    toggleFavorite,
    recordRecentItem,
  };
}
