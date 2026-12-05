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

interface SearchBarProps {
    className?: string;
}

/**
 * Desktop search bar with debounced autocomplete dropdown.
 */
export function SearchBar({ className = '' }: SearchBarProps) {
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>(
        []
    );
    const [isLoading, setIsLoading] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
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
        setHighlightedIndex(-1);

        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
            fetchSuggestions(value);
        }, 300);

        setShowDropdown(value.trim().length >= 2);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setHighlightedIndex((prev) =>
                    prev < suggestions.length - 1 ? prev + 1 : prev
                );
                break;
            case 'ArrowUp':
                e.preventDefault();
                setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
                break;
            case 'Enter':
                e.preventDefault();
                if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
                    handleSuggestionClick(suggestions[highlightedIndex]);
                } else {
                    handleSearch();
                }
                break;
            case 'Escape':
                setShowDropdown(false);
                inputRef.current?.blur();
                break;
        }
    };

    const handleSearch = () => {
        if (!query.trim()) return;
        setShowDropdown(false);
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    };

    const handleSuggestionClick = (suggestion: AutocompleteSuggestion) => {
        setShowDropdown(false);
        setQuery(suggestion.title);
        router.push(`/listing/${suggestion.id}`);
    };

    const handleClear = () => {
        setQuery('');
        setSuggestions([]);
        setShowDropdown(false);
        inputRef.current?.focus();
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node) &&
                !inputRef.current?.contains(event.target as Node)
            ) {
                setShowDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () =>
            document.removeEventListener('mousedown', handleClickOutside);
    }, []);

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
        <div className={`relative ${className}`} ref={dropdownRef}>
            <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                    <Search className="h-4 w-4 text-[#8a847c]" />
                </div>

                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => {
                        if (query.trim().length >= 2) {
                            setShowDropdown(true);
                        }
                    }}
                    placeholder="Search couches, textbooks, bikes..."
                    className="block w-full rounded-full border border-[#e7e4dd] bg-white py-2 pl-10 pr-10 text-sm text-[#161513] placeholder:text-[#8a847c] transition-colors hover:border-[#d4cfc4] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                />

                <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                    {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#8a847c]" />
                    ) : query ? (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="rounded-full p-0.5 text-[#8a847c] hover:text-[#161513]"
                            aria-label="Clear search"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    ) : null}
                </div>
            </div>

            {showDropdown && (suggestions.length > 0 || isLoading) && (
                <div className="absolute z-50 mt-2 max-h-96 w-full overflow-auto rounded-2xl border border-[#e7e4dd] bg-white shadow-[0_12px_32px_rgba(22,21,19,0.1)]">
                    <ul className="py-1.5">
                        {suggestions.map((suggestion, index) => (
                            <li
                                key={suggestion.id}
                                onClick={() =>
                                    handleSuggestionClick(suggestion)
                                }
                                className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors ${
                                    index === highlightedIndex
                                        ? 'bg-[#fbf6ea]'
                                        : 'hover:bg-[#faf9f6]'
                                }`}
                            >
                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#f3f1ec]">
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
                            </li>
                        ))}
                    </ul>

                    <div className="border-t border-[#e7e4dd] bg-[#faf9f6] px-4 py-2.5">
                        <button
                            type="button"
                            onClick={handleSearch}
                            className="flex w-full items-center gap-2 text-left text-sm font-medium text-[#967028] hover:text-[#161513]"
                        >
                            <Search className="h-4 w-4" />
                            Search all results for &quot;{query}&quot;
                        </button>
                    </div>
                </div>
            )}

            {showDropdown &&
                !isLoading &&
                query.trim().length >= 2 &&
                suggestions.length === 0 && (
                    <div className="absolute z-50 mt-2 w-full rounded-2xl border border-[#e7e4dd] bg-white px-4 py-4 shadow-[0_12px_32px_rgba(22,21,19,0.1)]">
                        <p className="text-center text-sm text-[#57534e]">
                            No quick matches. Press Enter to search all items.
                        </p>
                    </div>
                )}
        </div>
    );
}
