'use client';

import { useEffect, useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Listing } from '@/types/listing';
import { ListingCard } from './ListingCard';

interface RecentListingsProps {
    listings: Listing[];
}

/**
 * Recent listings carousel with autoplay
 * Horizontal scroll with arrow buttons on desktop, swipe on mobile
 * Autoplay with 3 second delay, pauses on hover
 */
export function RecentListings({ listings }: RecentListingsProps) {
    const [emblaRef, emblaApi] = useEmblaCarousel(
        {
            loop: true,
            align: 'start',
            slidesToScroll: 1,
            skipSnaps: false,
        },
        [
            Autoplay({
                delay: 3000,
                stopOnInteraction: false,
                stopOnMouseEnter: true,
            }),
        ]
    );

    const scrollPrev = useCallback(() => {
        if (emblaApi) emblaApi.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        if (emblaApi) emblaApi.scrollNext();
    }, [emblaApi]);

    if (!listings || listings.length === 0) {
        return null;
    }

    return (
        <section className="pt-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-end justify-between mb-8 gap-4">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-bold uppercase tracking-wide text-lime mb-3">
                            <span className="pulse-dot h-2 w-2 rounded-full bg-lime" />
                            Live
                        </span>
                        <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                            Fresh drops from fellow Dores
                        </h2>
                    </div>

                    {/* Desktop arrow buttons */}
                    <div className="hidden md:flex gap-2">
                        <button
                            onClick={scrollPrev}
                            className="p-3 rounded-full bg-gray-100 hover:bg-ink hover:text-white transition-colors"
                            aria-label="Previous slide"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                            onClick={scrollNext}
                            className="p-3 rounded-full bg-gray-100 hover:bg-ink hover:text-white transition-colors"
                            aria-label="Next slide"
                        >
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                {/* Carousel */}
                <div className="overflow-hidden" ref={emblaRef}>
                    <div className="flex gap-4">
                        {listings.map((listing) => (
                            <div key={listing.id} className="flex-none w-64">
                                <ListingCard listing={listing} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Mobile navigation hint */}
                <div className="md:hidden text-center mt-6 text-sm text-gray-500">
                    Swipe to browse more
                </div>
            </div>
        </section>
    );
}
