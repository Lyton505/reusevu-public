'use client';

import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
    useCallback,
} from 'react';
import type { Listing, FavoritesResponse } from '@reusevu/shared-types';
import { useAuth } from './AuthContext';
import { appConfig } from '@/lib/config';

interface FavoritesContextType {
    favorites: Listing[];
    favoritedIds: Set<string>;
    loading: boolean;
    error: string | null;
    addToFavorites: (listingId: string) => Promise<void>;
    removeFromFavorites: (listingId: string) => Promise<void>;
    isFavorited: (listingId: string) => boolean;
    refetch: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(
    undefined
);

/**
 * Favorites context provider component
 * Manages user's favorited listings (cart items) with backend persistence
 */
export function FavoritesProvider({ children }: { children: ReactNode }) {
    const { user, getIdToken } = useAuth();
    const [favorites, setFavorites] = useState<Listing[]>([]);
    const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    /**
     * Fetch user's favorited listings from backend
     */
    const fetchFavorites = useCallback(async () => {
        if (!user) {
            setFavorites([]);
            setFavoritedIds(new Set());
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const token = await getIdToken();
            if (!token) {
                throw new Error('No auth token available');
            }

            const response = await fetch(
                `${appConfig.backendBaseUrl}/favorites`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                throw new Error('Failed to fetch favorites');
            }

            const data: FavoritesResponse = await response.json();
            setFavorites(data.items);
            setFavoritedIds(new Set(data.items.map((item) => item.id)));
        } catch (err) {
            // console.error('Error fetching favorites:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    }, [user, getIdToken]);

    /**
     * Add a listing to favorites with optimistic update
     */
    const addToFavorites = useCallback(
        async (listingId: string) => {
            if (!user) return;

            // Optimistic update
            const previousFavoritedIds = new Set(favoritedIds);
            setFavoritedIds((prev) => new Set([...prev, listingId]));

            try {
                const token = await getIdToken();
                if (!token) {
                    throw new Error('No auth token available');
                }

                const response = await fetch(
                    `${appConfig.backendBaseUrl}/favorites/${listingId}`,
                    {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (!response.ok) {
                    throw new Error('Failed to add to favorites');
                }

                // Refetch to get full listing details
                await fetchFavorites();
            } catch (err) {
                // console.error('Error adding to favorites:', err);
                // Rollback optimistic update
                setFavoritedIds(previousFavoritedIds);
                setError(err instanceof Error ? err.message : 'Unknown error');
            }
        },
        [user, getIdToken, favoritedIds, fetchFavorites]
    );

    /**
     * Remove a listing from favorites with optimistic update
     */
    const removeFromFavorites = useCallback(
        async (listingId: string) => {
            if (!user) return;

            // Optimistic update
            const previousFavorites = favorites;
            const previousFavoritedIds = new Set(favoritedIds);

            setFavorites((prev) =>
                prev.filter((item) => item.id !== listingId)
            );
            setFavoritedIds((prev) => {
                const newSet = new Set(prev);
                newSet.delete(listingId);
                return newSet;
            });

            try {
                const token = await getIdToken();
                if (!token) {
                    throw new Error('No auth token available');
                }

                const response = await fetch(
                    `${appConfig.backendBaseUrl}/favorites/${listingId}`,
                    {
                        method: 'DELETE',
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (!response.ok) {
                    throw new Error('Failed to remove from favorites');
                }
            } catch (err) {
                // console.error('Error removing from favorites:', err);
                // Rollback optimistic update
                setFavorites(previousFavorites);
                setFavoritedIds(previousFavoritedIds);
                setError(err instanceof Error ? err.message : 'Unknown error');
            }
        },
        [user, getIdToken, favorites, favoritedIds]
    );

    /**
     * Check if a listing is favorited
     */
    const isFavorited = useCallback(
        (listingId: string) => {
            return favoritedIds.has(listingId);
        },
        [favoritedIds]
    );

    /**
     * Manually refetch favorites
     */
    const refetch = useCallback(async () => {
        await fetchFavorites();
    }, [fetchFavorites]);

    // Fetch favorites when user logs in
    useEffect(() => {
        if (user) {
            fetchFavorites();
        } else {
            setFavorites([]);
            setFavoritedIds(new Set());
        }
    }, [user, fetchFavorites]);

    const value = {
        favorites,
        favoritedIds,
        loading,
        error,
        addToFavorites,
        removeFromFavorites,
        isFavorited,
        refetch,
    };

    return (
        <FavoritesContext.Provider value={value}>
            {children}
        </FavoritesContext.Provider>
    );
}

/**
 * Hook to access favorites context
 * Must be used within FavoritesProvider
 */
export function useFavorites() {
    const context = useContext(FavoritesContext);
    if (context === undefined) {
        throw new Error('useFavorites must be used within FavoritesProvider');
    }
    return context;
}
