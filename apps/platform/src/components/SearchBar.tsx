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
 * SearchBar Component with Amazon-style autocomplete dropdown
 * - Debounced input (300ms)
 * - Shows suggestions as user types
 * - Clicking suggestion navigates to listing
 * - Enter key performs full search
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

    // Debounced autocomplete fetch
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

    // Handle input change with debounce
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setQuery(value);
        setHighlightedIndex(-1);

        // Clear previous debounce
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        // Debounce autocomplete
        debounceRef.current = setTimeout(() => {
            fetchSuggestions(value);
        }, 300);

        // Show dropdown if we have query
        setShowDropdown(value.trim().length >= 2);
    };

    // Handle keyboard navigation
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
                    // Navigate to highlighted suggestion
                    handleSuggestionClick(suggestions[highlightedIndex]);
                } else {
                    // Perform search
                    handleSearch();
                }
                break;
            case 'Escape':
                setShowDropdown(false);
                inputRef.current?.blur();
                break;
        }
    };

    // Handle search submission
    const handleSearch = () => {
        if (!query.trim()) return;

        setShowDropdown(false);
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    };

    // Handle suggestion click
    const handleSuggestionClick = (suggestion: AutocompleteSuggestion) => {
        setShowDropdown(false);
        setQuery(suggestion.title);
        router.push(`/listing/${suggestion.id}`);
    };

    // Clear search
    const handleClear = () => {
        setQuery('');
        setSuggestions([]);
        setShowDropdown(false);
        inputRef.current?.focus();
    };

    // Close dropdown when clicking outside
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

    // Cleanup debounce on unmount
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
        return `$${price}`;
    };

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            {/* Search Input */}
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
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
                    placeholder="Search for items..."
                    className="block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />

                {/* Loading or Clear Button */}
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    {isLoading ? (
                        <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                    ) : query ? (
                        <button
                            onClick={handleClear}
                            className="text-gray-400 hover:text-gray-600 focus:outline-none"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    ) : null}
                </div>
            </div>

            {/* Autocomplete Dropdown */}
            {showDropdown && (suggestions.length > 0 || isLoading) && (
                <div className="absolute z-50 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 max-h-96 overflow-auto">
                    {/* Suggestions List */}
                    <ul className="py-1">
                        {suggestions.map((suggestion, index) => (
                            <li
                                key={suggestion.id}
                                onClick={() =>
                                    handleSuggestionClick(suggestion)
                                }
                                className={`px-4 py-3 cursor-pointer flex items-center gap-3 ${
                                    index === highlightedIndex
                                        ? 'bg-indigo-50'
                                        : 'hover:bg-gray-50'
                                }`}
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
                            </li>
                        ))}
                    </ul>

                    {/* Search All Results Link */}
                    <div className="border-t border-gray-200 py-2 px-4 bg-gray-50">
                        <button
                            onClick={handleSearch}
                            className="w-full text-left text-sm text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-2"
                        >
                            <Search className="h-4 w-4" />
                            Search for &quot;{query}&quot;
                        </button>
                    </div>
                </div>
            )}

            {/* No Results Message */}
            {showDropdown &&
                !isLoading &&
                query.trim().length >= 2 &&
                suggestions.length === 0 && (
                    <div className="absolute z-50 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 py-4 px-4">
                        <p className="text-sm text-gray-500 text-center">
                            No items found. Press Enter to search anyway.
                        </p>
                    </div>
                )}
        </div>
    );
}
