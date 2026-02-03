'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';

interface AutocompleteSuggestion {
    id: string;
    title: string;
    price: number | null;
    imageUrl: string | null;
}

interface MobileSearchBarProps {
    onClose: () => void;
}

/**
 * Mobile-optimized SearchBar with autocomplete that overrides common searches
 * - Shows common searches when input is empty
 * - Shows autocomplete suggestions when user types (replaces common searches)
 * - Navigates to listing on suggestion click or search page on enter
 */
export function MobileSearchBar({ onClose }: MobileSearchBarProps) {
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>(
        []
    );
    const [isLoading, setIsLoading] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const commonSearches = [
        'Leather Jacket',
        'Scooter',
        'Laptop',
        'Textbooks',
        'Bike',
        'Dorm Furniture',
        'Winter Coat',
        'Desk',
        'Mini Fridge',
        'Backpack',
    ];

    /**
     * Fetch autocomplete suggestions from API
     */
    const fetchSuggestions = useCallback(async (searchQuery: string) => {
        if (!searchQuery || searchQuery.trim().length < 2) {
            setSuggestions([]);
            return;
        }

        setIsLoading(true);
        try {
            const response = await apiClient(
                `/search/autocomplete?q=${encodeURIComponent(searchQuery)}&limit=5`
            );

            if (response.ok) {
                const data = await response.json();
                setSuggestions(data.suggestions || []);
            }
        } catch (error) {
            // console.error('Autocomplete error:', error);
            setSuggestions([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    /**
     * Handle input change with debounce
     */
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setQuery(value);

        // Clear previous debounce
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        // Debounce autocomplete
        if (value.trim().length >= 2) {
            debounceRef.current = setTimeout(() => {
                fetchSuggestions(value);
            }, 300);
        } else {
            // Clear suggestions if query is too short
            setSuggestions([]);
        }
    };

    /**
     * Handle search submission
     */
    const handleSearch = (searchTerm?: string) => {
        const searchQuery = searchTerm || query.trim();
        if (!searchQuery) return;

        onClose();
        router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    };

    /**
     * Handle suggestion click - navigate to listing
     */
    const handleSuggestionClick = (suggestion: AutocompleteSuggestion) => {
        onClose();
        router.push(`/listing/${suggestion.id}`);
    };

    /**
     * Handle common search click
     */
    const handleCommonSearchClick = (searchTerm: string) => {
        handleSearch(searchTerm);
    };

    /**
     * Clear search
     */
    const handleClear = () => {
        setQuery('');
        setSuggestions([]);
        inputRef.current?.focus();
    };

    /**
     * Handle keyboard navigation
     */
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch();
        }
    };

    /**
     * Cleanup debounce on unmount
     */
    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, []);

    /**
     * Format price display
     */
    const formatPrice = (price: number | null) => {
        if (price === null) return 'Best Offer';
        if (price === 0) return 'Free';
        return `$${price}`;
    };

    return (
        <div className="flex flex-col h-full">
            {/* Search Input */}
            <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Find a good deal"
                    className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    autoFocus
                />
                {/* Loading or Clear Button */}
                {(isLoading || query) && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {isLoading ? (
                            <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                        ) : (
                            <button
                                onClick={handleClear}
                                className="text-gray-400 hover:text-gray-600 focus:outline-none"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Content Area - Shows either autocomplete results or common searches */}
            <div className="flex-1 overflow-y-auto">
                {query.trim().length >= 2 ? (
                    // Autocomplete Results
                    <>
                        {suggestions.length > 0 && (
                            <div className="space-y-1">
                                {suggestions.map((suggestion) => (
                                    <div
                                        key={suggestion.id}
                                        onClick={() =>
                                            handleSuggestionClick(suggestion)
                                        }
                                        className="flex items-center gap-3 p-3 hover:bg-gray-50 rounded-lg cursor-pointer"
                                    >
                                        {/* Thumbnail */}
                                        <div className="flex-shrink-0 w-12 h-12 bg-gray-100 rounded overflow-hidden">
                                            {suggestion.imageUrl ? (
                                                <img
                                                    src={suggestion.imageUrl}
                                                    alt={suggestion.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                    <Search className="h-5 w-5" />
                                                </div>
                                            )}
                                        </div>

                                        {/* Title and Price */}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-gray-900 truncate">
                                                {suggestion.title}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                {formatPrice(suggestion.price)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* No Results Message */}
                        {!isLoading && suggestions.length === 0 && (
                            <div className="py-8 text-center">
                                <p className="text-sm text-gray-500 mb-4">
                                    No items found. Press Enter to search
                                    anyway.
                                </p>
                            </div>
                        )}

                        {/* Search All Link */}
                        {suggestions.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-gray-200">
                                <button
                                    onClick={() => handleSearch()}
                                    className="w-full text-left py-3 px-4 text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-2 hover:bg-gray-50 rounded-lg"
                                >
                                    <Search className="h-5 w-5" />
                                    Search for &quot;{query}&quot;
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    // Common Searches
                    <>
                        <div className="flex items-center gap-2 mb-4 text-gray-600">
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                                />
                            </svg>
                            <span className="font-medium">
                                Common Searches (last 30 days):
                            </span>
                        </div>
                        <div className="space-y-2">
                            {commonSearches.map((trend) => (
                                <button
                                    key={trend}
                                    onClick={() =>
                                        handleCommonSearchClick(trend)
                                    }
                                    className="block w-full text-left py-3 px-4 hover:bg-gray-50 rounded-lg border-b border-gray-100"
                                >
                                    {trend}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
