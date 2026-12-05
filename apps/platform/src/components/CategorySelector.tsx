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
    /** Whether to stick below the navbar (true on home, false when embedded). */
    sticky?: boolean;
}

/**
 * Slim horizontal category pill bar aligned with Lost & Found's chip style,
 * with edge fade masks so pills never clip harshly.
 */
export function CategorySelector({
    selectedCategory,
    onCategoryChange,
    sticky = true,
}: CategorySelectorProps) {
    const [emblaRef, emblaApi] = useEmblaCarousel({
        loop: false,
        align: 'start',
        slidesToScroll: 'auto',
        containScroll: 'trimSnaps',
        dragFree: true,
    });

    const scrollPrev = useCallback(() => {
        emblaApi?.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        emblaApi?.scrollNext();
    }, [emblaApi]);

    return (
        <div
            className={`border-b border-[#e7e4dd] bg-white/95 backdrop-blur-sm ${
                sticky ? 'sticky top-16 z-40' : ''
            }`}
        >
            <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">
                <div className="relative flex items-center gap-2">
                    <button
                        type="button"
                        onClick={scrollPrev}
                        className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e7e4dd] bg-white text-[#57534e] transition-colors hover:border-[#d4cfc4] hover:text-[#161513] md:flex"
                        aria-label="Scroll categories left"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="relative min-w-0 flex-1">
                        <div className="overflow-hidden" ref={emblaRef}>
                            <div className="flex gap-2 pr-6">
                                {ALL_CATEGORIES.map((category) => {
                                    const Icon = category.icon;
                                    const isSelected =
                                        category.slug === selectedCategory;

                                    return (
                                        <button
                                            key={category.slug}
                                            type="button"
                                            onClick={() =>
                                                onCategoryChange(category.slug)
                                            }
                                            className={`flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                                                isSelected
                                                    ? 'border-[#161513] bg-[#161513] text-white'
                                                    : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4] hover:bg-[#faf9f6] hover:text-[#161513]'
                                            }`}
                                            aria-pressed={isSelected}
                                            aria-label={`Filter by ${category.label}`}
                                        >
                                            <Icon className="h-3.5 w-3.5 shrink-0" />
                                            <span>{category.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Soft right fade so pills never slice abruptly */}
                        <div
                            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-white to-transparent"
                            aria-hidden="true"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={scrollNext}
                        className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e7e4dd] bg-white text-[#57534e] transition-colors hover:border-[#d4cfc4] hover:text-[#161513] md:flex"
                        aria-label="Scroll categories right"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}
