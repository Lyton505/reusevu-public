'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2, TrendingUp } from 'lucide-react';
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

const COMMON_SEARCHES = [
    'Desk',
    'Mini Fridge',
    'Bike',
    'Scooter',
    'Textbooks',
    'Monitor',
    'Mirror',
    'Couch',
    'Winter Coat',
    'Backpack',
];

/**
 * Mobile full-screen search sheet with autocomplete and popular search chips.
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
        } catch {
            setSuggestions([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setQuery(value);

        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        if (value.trim().length >= 2) {
            debounceRef.current = setTimeout(() => {
                fetchSuggestions(value);
            }, 300);
        } else {
            setSuggestions([]);
        }
    };

    const handleSearch = (searchTerm?: string) => {
        const searchQuery = searchTerm || query.trim();
        if (!searchQuery) return;
        onClose();
        router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    };

    const handleSuggestionClick = (suggestion: AutocompleteSuggestion) => {
        onClose();
        router.push(`/listing/${suggestion.id}`);
    };

    const handleClear = () => {
        setQuery('');
        setSuggestions([]);
        inputRef.current?.focus();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch();
        }
    };

    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const formatPrice = (price: number | null) => {
        if (price === null) return 'Best Offer';
        if (price === 0) return 'Free';
        return `$${price.toLocaleString()}`;
    };

    return (
        <div className="flex h-full flex-col">
            <div className="relative mb-5">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a847c]" />
                <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Search couches, textbooks, bikes..."
                    className="w-full rounded-full border border-[#d4cfc4] bg-[#faf9f6] py-2.5 pl-10 pr-10 text-sm text-[#161513] placeholder:text-[#8a847c] focus:border-[#967028] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                    autoFocus
                />
                {(isLoading || query) && (
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                        {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin text-[#8a847c]" />
                        ) : (
                            <button
                                type="button"
                                onClick={handleClear}
                                className="text-[#8a847c] hover:text-[#161513]"
                                aria-label="Clear search"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto">
                {query.trim().length >= 2 ? (
                    <>
                        {suggestions.length > 0 && (
                            <div className="space-y-1">
                                {suggestions.map((suggestion) => (
                                    <div
                                        key={suggestion.id}
                                        onClick={() =>
                                            handleSuggestionClick(suggestion)
                                        }
                                        className="flex cursor-pointer items-center gap-3 rounded-xl p-2.5 hover:bg-[#faf9f6]"
                                    >
                                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f3f1ec]">
                                            {suggestion.imageUrl ? (
                                                <img
                                                    src={suggestion.imageUrl}
                                                    alt={suggestion.title}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-[#8a847c]">
                                                    <Search className="h-4 w-4" />
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium text-[#161513]">
                                                {suggestion.title}
                                            </p>
                                            <p className="text-xs font-medium tabular-nums text-[#57534e]">
                                                {formatPrice(suggestion.price)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {!isLoading && suggestions.length === 0 && (
                            <div className="py-8 text-center">
                                <p className="text-sm text-[#57534e]">
                                    No quick matches. Press Enter to search all
                                    items.
                                </p>
                            </div>
                        )}

                        {suggestions.length > 0 && (
                            <div className="mt-3 border-t border-[#e7e4dd] pt-3">
                                <button
                                    type="button"
                                    onClick={() => handleSearch()}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#967028] hover:bg-[#fbf6ea]"
                                >
                                    <Search className="h-4 w-4" />
                                    Search all for &quot;{query}&quot;
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div>
                        <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#8a847c]">
                            <TrendingUp className="h-3.5 w-3.5" />
                            Popular searches
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {COMMON_SEARCHES.map((term) => (
                                <button
                                    key={term}
                                    type="button"
                                    onClick={() => handleSearch(term)}
                                    className="rounded-full border border-[#e7e4dd] bg-[#faf9f6] px-3.5 py-1.5 text-sm font-medium text-[#161513] transition-colors hover:border-[#d4cfc4] hover:bg-[#f3f1ec]"
                                >
                                    {term}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
