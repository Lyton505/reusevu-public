'use client';

import { X, SlidersHorizontal } from 'lucide-react';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { SortOption } from './SortDropdown';

interface MobileFilterSortProps {
    sortBy: SortOption;
    onSortChange: (value: SortOption) => void;
    searchOnly?: boolean;
}

const sortOptions = [
    { value: 'newest' as const, label: 'Newest' },
    { value: 'direct' as const, label: 'Direct/Verified' },
    { value: 'price-asc' as const, label: 'Price: Low to High' },
    { value: 'price-desc' as const, label: 'Price: High to Low' },
];

const searchSortOptions = [
    { value: 'relevance' as const, label: 'Most Relevant' },
    { value: 'newest' as const, label: 'Newest' },
    { value: 'direct' as const, label: 'Direct/Verified' },
    { value: 'price-asc' as const, label: 'Price: Low to High' },
    { value: 'price-desc' as const, label: 'Price: High to Low' },
];

/**
 * Mobile filter and sort modal/sheet component
 */
export function MobileFilterSort({
    sortBy,
    onSortChange,
    searchOnly = false,
}: MobileFilterSortProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);

    // Track client-side mounting for portal
    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    // Prevent body scroll when modal is open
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

    const handleSortChange = (value: SortOption) => {
        onSortChange(value);
        setIsOpen(false);
    };

    const handleOpen = () => {
        // console.log('Opening mobile filter and sort modal');
        setIsOpen(true);
    };

    const handleClose = () => {
        setIsOpen(false);
    };

    // Render modal content
    const modalContent =
        isOpen && mounted ? (
            <div
                className="fixed inset-0 bg-black/50 z-50"
                onClick={handleClose}
            >
                {/* Modal Sheet (slides up from bottom) */}
                <div
                    className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl max-h-[80vh] overflow-auto animate-slide-up"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-4 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-gray-900">
                            Filter & Sort
                        </h2>
                        <button
                            onClick={handleClose}
                            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center transition-colors"
                            aria-label="Close"
                        >
                            <X className="w-5 h-5 text-gray-600" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-6">
                        {/* Sort Section */}
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">
                                Sort by
                            </h3>
                            {searchOnly ? (
                                <div className="w-full text-left px-4 py-3 rounded-lg border border-gray-300 bg-gray-100 text-gray-500 cursor-not-allowed">
                                    Most Relevant
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {(searchOnly
                                        ? searchSortOptions
                                        : sortOptions
                                    ).map((option) => (
                                        <button
                                            key={option.value}
                                            onClick={() =>
                                                handleSortChange(option.value)
                                            }
                                            className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                                                sortBy === option.value
                                                    ? 'border-gray-900 bg-gray-50 font-semibold text-gray-900'
                                                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                            }`}
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Price Range Section (UI only for now) */}
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">
                                Price Range
                            </h3>
                            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                                <p className="text-sm text-gray-500 text-center">
                                    Coming soon
                                </p>
                            </div>
                        </div>

                        {/* Condition Section (UI only for now) */}
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">
                                Condition
                            </h3>
                            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                                <p className="text-sm text-gray-500 text-center">
                                    Coming soon
                                </p>
                            </div>
                        </div>

                        {/* Freebies Toggle (UI only for now) */}
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">
                                Show Free Items Only
                            </h3>
                            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                                <p className="text-sm text-gray-500 text-center">
                                    Coming soon
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Footer (optional actions) */}
                    <div className="sticky bottom-0 bg-white border-t border-gray-200 p-4">
                        <button
                            onClick={handleClose}
                            className="w-full py-3 bg-gray-900 text-white rounded-lg font-semibold hover:bg-gray-800 transition-colors"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            </div>
        ) : null;

    return (
        <>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={handleOpen}
                className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors w-full justify-center touch-manipulation relative z-10"
                aria-label="Open filter and sort menu"
            >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filter & Sort</span>
            </button>

            {/* Modal Overlay - Rendered via Portal */}
            {mounted && createPortal(modalContent, document.body)}
        </>
    );
}
