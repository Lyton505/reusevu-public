'use client';

import { Check, ChevronDown } from 'lucide-react';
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
    { value: 'newest' as const, label: 'Newest first' },
    { value: 'direct' as const, label: 'Direct listings' },
    { value: 'price-asc' as const, label: 'Price: Low to high' },
    { value: 'price-desc' as const, label: 'Price: High to low' },
];

const searchSortOptions = [
    { value: 'relevance' as const, label: 'Most relevant' },
    { value: 'newest' as const, label: 'Newest first' },
    { value: 'direct' as const, label: 'Direct listings' },
    { value: 'price-asc' as const, label: 'Price: Low to high' },
    { value: 'price-desc' as const, label: 'Price: High to low' },
];

/**
 * Refined sort dropdown for desktop feeds.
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

    if (searchOnly) {
        return (
            <span className="inline-flex items-center rounded-full border border-[#e7e4dd] bg-white px-3.5 py-1.5 text-xs font-medium text-[#57534e]">
                Sorted by {selectedOption?.label.toLowerCase()}
            </span>
        );
    }

    return (
        <div ref={dropdownRef} className="relative">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="inline-flex items-center gap-2 rounded-full border border-[#e7e4dd] bg-white px-3.5 py-2 text-sm font-medium text-[#161513] transition-colors hover:border-[#d4cfc4] hover:bg-[#faf9f6]"
                aria-label="Sort listings"
                aria-expanded={isOpen}
            >
                <span className="text-[#8a847c]">Sort:</span>
                <span>{selectedOption?.label}</span>
                <ChevronDown
                    className={`h-4 w-4 text-[#8a847c] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isOpen && (
                <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-xl border border-[#e7e4dd] bg-white py-1 shadow-[0_12px_28px_rgba(22,21,19,0.1)]">
                    {displayOptions.map((option) => {
                        const isSelected = value === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                    onChange(option.value);
                                    setIsOpen(false);
                                }}
                                className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition-colors ${
                                    isSelected
                                        ? 'bg-[#fbf6ea] font-medium text-[#161513]'
                                        : 'text-[#57534e] hover:bg-[#faf9f6] hover:text-[#161513]'
                                }`}
                            >
                                <span>{option.label}</span>
                                {isSelected && (
                                    <Check className="h-4 w-4 text-[#967028]" />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
