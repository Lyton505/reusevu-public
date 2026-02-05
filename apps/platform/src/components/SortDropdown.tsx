'use client';

import { ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

export type SortOption =
    | 'relevance'
    | 'newest'
    | 'price-asc'
    | 'price-desc'
    | 'direct';

interface SortDropdownProps {
    value: SortOption;
    onChange: (value: SortOption) => void;
    searchOnly?: boolean;
}

const sortOptions = [
    { value: 'newest' as const, label: 'Newest First' },
    { value: 'direct' as const, label: 'Direct/Verified' },
    { value: 'price-asc' as const, label: 'Price: Low to High' },
    { value: 'price-desc' as const, label: 'Price: High to Low' },
];

const searchSortOptions = [
    { value: 'relevance' as const, label: 'Most Relevant' },
    { value: 'newest' as const, label: 'Newest First' },
    { value: 'direct' as const, label: 'Direct/Verified' },
    { value: 'price-asc' as const, label: 'Price: Low to High' },
    { value: 'price-desc' as const, label: 'Price: High to Low' },
];

/**
 * Sort dropdown component for desktop
 */
export function SortDropdown({
    value,
    onChange,
    searchOnly = false,
}: SortDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const displayOptions = searchOnly ? searchSortOptions : sortOptions;

    const selectedOption =
        displayOptions.find((opt) => opt.value === value) || displayOptions[0];

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    return (
        <div ref={dropdownRef} className="relative">
            <button
                onClick={() => !searchOnly && setIsOpen(!isOpen)}
                disabled={searchOnly}
                className={`flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg transition-colors text-sm font-medium text-gray-700 ${
                    searchOnly
                        ? 'cursor-not-allowed opacity-60'
                        : 'hover:bg-gray-50'
                }`}
                aria-label="Sort listings"
            >
                <span>Sort by: {selectedOption?.label}</span>
                {!searchOnly && (
                    <ChevronDown
                        className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                )}
            </button>

            {isOpen && !searchOnly && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                    {displayOptions.map((option) => (
                        <button
                            key={option.value}
                            onClick={() => {
                                onChange(option.value);
                                setIsOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 hover:bg-gray-50 transition-colors text-sm ${
                                value === option.value
                                    ? 'bg-gray-50 font-semibold text-gray-900'
                                    : 'text-gray-700'
                            }`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
