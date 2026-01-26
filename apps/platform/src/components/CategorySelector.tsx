'use client';

import { useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
    ALL_CATEGORIES,
    type ProductCategorySlug,
} from '@/lib/constants/categories';

interface CategorySelectorProps {
    selectedCategory: ProductCategorySlug;
    onCategoryChange: (category: ProductCategorySlug) => void;
}

/**
 * Horizontal category selector with Embla Carousel
 * Displays all categories with icons as clickable chips
 * Supports keyboard navigation and touch scrolling
 */
export function CategorySelector({
    selectedCategory,
    onCategoryChange,
}: CategorySelectorProps) {
    const [emblaRef, emblaApi] = useEmblaCarousel({
        loop: false,
        align: 'center',
        slidesToScroll: 'auto',
        containScroll: 'trimSnaps',
        dragFree: true,
    });

    const scrollPrev = useCallback(() => {
        if (emblaApi) emblaApi.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        if (emblaApi) emblaApi.scrollNext();
    }, [emblaApi]);

    return (
        <div className="bg-white border-b border-gray-200 sticky top-16 z-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="relative flex items-center gap-3">
                    {/* Desktop arrow buttons */}
                    <button
                        onClick={scrollPrev}
                        className="hidden md:flex items-center justify-center p-2 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors shrink-0"
                        aria-label="Scroll categories left"
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </button>

                    {/* Carousel */}
                    <div className="overflow-hidden flex-1" ref={emblaRef}>
                        <div className="flex gap-2">
                            {ALL_CATEGORIES.map((category) => {
                                const Icon = category.icon;
                                const isSelected =
                                    category.slug === selectedCategory;

                                return (
                                    <button
                                        key={category.slug}
                                        onClick={() =>
                                            onCategoryChange(category.slug)
                                        }
                                        className={`
                                            flex-none flex items-center gap-2 px-4 py-2.5 rounded-full
                                            border-2 transition-all font-medium text-sm
                                            ${
                                                isSelected
                                                    ? 'border-[#CFAE70] bg-[#CFAE70] text-gray-900'
                                                    : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400 hover:bg-gray-50'
                                            }
                                        `}
                                        aria-pressed={isSelected}
                                        aria-label={`Filter by ${category.label}`}
                                    >
                                        <Icon className="h-4 w-4" />
                                        <span className="whitespace-nowrap">
                                            {category.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Desktop arrow buttons */}
                    <button
                        onClick={scrollNext}
                        className="hidden md:flex items-center justify-center p-2 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors shrink-0"
                        aria-label="Scroll categories right"
                    >
                        <ChevronRight className="h-5 w-5" />
                    </button>
                </div>

                {/* Mobile swipe hint */}
                <div className="md:hidden text-center mt-2 text-xs text-gray-500">
                    Swipe to browse categories
                </div>
            </div>
        </div>
    );
}
