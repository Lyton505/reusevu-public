'use client';

import { ArrowUpDown, Check, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { SortOption } from './SortDropdown';

interface MobileFilterSortProps {
    sortBy: SortOption;
    onSortChange: (value: SortOption) => void;
    searchOnly?: boolean;
}

const sortOptions = [
    { value: 'newest' as const, label: 'Newest first' },
    { value: 'direct' as const, label: 'Direct listings' },
    { value: 'price-asc' as const, label: 'Price: Low to high' },
    { value: 'price-desc' as const, label: 'Price: High to low' },
];

/**
 * Compact mobile sort trigger and bottom sheet (without unfinished placeholder blocks).
 */
export function MobileFilterSort({
    sortBy,
    onSortChange,
    searchOnly = false,
}: MobileFilterSortProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    if (searchOnly) {
        return null;
    }

    const activeLabel =
        sortOptions.find((opt) => opt.value === sortBy)?.label || 'Sort';

    const handleSortChange = (value: SortOption) => {
        onSortChange(value);
        setIsOpen(false);
    };

    const modalContent =
        isOpen && mounted ? (
            <div
                className="fixed inset-0 z-50 bg-[#161513]/45 backdrop-blur-[1px]"
                onClick={() => setIsOpen(false)}
            >
                <div
                    className="animate-slide-up fixed bottom-0 left-0 right-0 rounded-t-2xl bg-white shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between border-b border-[#e7e4dd] px-5 py-4">
                        <h2 className="font-display text-base font-semibold text-[#161513]">
                            Sort listings
                        </h2>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="rounded-full p-1.5 text-[#57534e] hover:bg-[#f3f1ec]"
                            aria-label="Close"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="space-y-1.5 p-4 pb-8">
                        {sortOptions.map((option) => {
                            const isSelected = sortBy === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() =>
                                        handleSortChange(option.value)
                                    }
                                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                                        isSelected
                                            ? 'border-[#161513] bg-[#faf9f6] font-semibold text-[#161513]'
                                            : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4]'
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
                </div>
            </div>
        ) : null;

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e4dd] bg-white px-3.5 py-1.5 text-xs font-medium text-[#161513] transition-colors hover:border-[#d4cfc4] active:bg-[#f3f1ec]"
                aria-label="Sort listings"
            >
                <ArrowUpDown className="h-3.5 w-3.5 text-[#8a847c]" />
                <span>{sortBy === 'newest' ? 'Sort' : activeLabel}</span>
            </button>

            {mounted && createPortal(modalContent, document.body)}
        </>
    );
}
